using System.Data;
using Microsoft.Data.SqlClient;
using Microsoft.EntityFrameworkCore;
using Rental_Property_website.Data;
using Rental_Property_website.DTOs.Common;
using Rental_Property_website.DTOs.Governance;
using Rental_Property_website.Exceptions;
using Rental_Property_website.Models;
using Rental_Property_website.Services.Interfaces;

namespace Rental_Property_website.Services.Implementations
{
    public class PenaltyService : IPenaltyService
    {
        private readonly AppDbContext _context;
        private readonly ILogger<PenaltyService> _logger;

        public PenaltyService(
            AppDbContext context,
            ILogger<PenaltyService> logger)
        {
            _context = context;
            _logger = logger;
        }

        private static string ResolvePenaltyType(string? rawType)
        {
            var trimmed = rawType?.Trim() ?? string.Empty;
            if (string.IsNullOrEmpty(trimmed) || trimmed.Equals("Addition", StringComparison.OrdinalIgnoreCase))
            {
                return "Addition";
            }

            if (trimmed.Equals("Deduction", StringComparison.OrdinalIgnoreCase))
            {
                return "Deduction";
            }

            throw new BadRequestException("Penalty type must be 'Addition' or 'Deduction'. Use the Bans endpoint for bans.");
        }

        private static string ComputeRemainingInvoiceStatus(
            decimal newRemaining,
            decimal completedPaid,
            DateOnly dueDate,
            DateOnly today)
        {
            if (newRemaining <= 0m)
            {
                return "Paid";
            }

            if (completedPaid > 0m)
            {
                return "Partially Paid";
            }

            if (dueDate < today)
            {
                return "Overdue";
            }

            return "Unpaid";
        }

        public async Task<PenaltyItemDto> CreatePenaltyAsync(int adminId, CreatePenaltyDto dto, CancellationToken ct = default)
        {
            var isAdmin = await _context.Admins
                .AsNoTracking()
                .AnyAsync(a => a.UserId == adminId, ct);

            if (!isAdmin)
            {
                throw new ForbiddenException("Access denied. Only admins can issue penalties.");
            }

            var penaltyType = ResolvePenaltyType(dto.Type);

            if (dto.Amount < 0m || dto.Amount > 1_000_000m)
            {
                throw new BadRequestException("Penalty amount must be between 0 and 1,000,000 EGP.");
            }

            var cleanedReason = dto.Reason?.Trim() ?? string.Empty;
            if (cleanedReason.Length < 3 || cleanedReason.Length > 300)
            {
                throw new BadRequestException("Penalty reason must be between 3 and 300 characters.");
            }

            if (dto.DueDays < 0 || dto.DueDays > 365)
            {
                throw new BadRequestException("Due days must be between 0 and 365.");
            }

            var invoiceAction = NormalizeInvoiceAction(dto.InvoiceAction);

            if (dto.TenantId.HasValue && dto.LandlordId.HasValue)
            {
                throw new BadRequestException("A penalty must target either a Tenant or a Landlord, never both.");
            }

            var targetUserId = dto.RecipientUserId ?? dto.TenantId ?? dto.LandlordId;
            if (!targetUserId.HasValue || targetUserId.Value <= 0)
            {
                throw new BadRequestException("A valid Tenant or Landlord recipient must be specified.");
            }

            if (dto.TenantId.HasValue && dto.TenantId.Value != targetUserId.Value)
            {
                throw new BadRequestException("RecipientUserId does not match TenantId.");
            }

            if (dto.LandlordId.HasValue && dto.LandlordId.Value != targetUserId.Value)
            {
                throw new BadRequestException("RecipientUserId does not match LandlordId.");
            }

            var targetUser = await _context.Users
                .AsNoTracking()
                .Where(u => u.UserId == targetUserId.Value)
                .Select(u => new
                {
                    u.UserId,
                    IsAdmin = u.Admin != null,
                    IsTenant = u.Tenant != null,
                    IsLandlord = u.Landlord != null
                })
                .FirstOrDefaultAsync(ct);

            if (targetUser == null)
            {
                throw new NotFoundException("Target user was not found.");
            }

            if (targetUser.IsAdmin)
            {
                throw new BadRequestException("Administrator accounts cannot receive penalties.");
            }

            if (!targetUser.IsTenant && !targetUser.IsLandlord)
            {
                throw new BadRequestException("Target user must be a Tenant or a Landlord.");
            }

            if (dto.TenantId.HasValue && !targetUser.IsTenant)
            {
                throw new BadRequestException("Specified TenantId does not belong to a Tenant account.");
            }

            if (dto.LandlordId.HasValue && !targetUser.IsLandlord)
            {
                throw new BadRequestException("Specified LandlordId does not belong to a Landlord account.");
            }

            // Non-complaint-linked (Direct) penalties CANNOT attach complaint invoice/expense actions.
            if (!dto.ComplaintId.HasValue)
            {
                if (invoiceAction != "None"
                    || dto.TargetInvoiceId.HasValue
                    || dto.NewInvoiceDueDate.HasValue)
                {
                    throw new BadRequestException(
                        "Complaint financial actions ('DecreaseTenantInvoice', 'LandlordExpense', or 'AddTenantInvoice') are only allowed on complaint-linked penalties.");
                }
            }

            string? complaintFiledBy = null;
            int? complaintLeaseId = null;
            int? complaintTenantId = null;

            if (dto.ComplaintId.HasValue)
            {
                var complaintInfo = await _context.Complaints
                    .AsNoTracking()
                    .Where(c => c.ComplaintId == dto.ComplaintId.Value)
                    .Select(c => new
                    {
                        c.Status,
                        c.FiledBy,
                        c.LeaseId,
                        TenantId = c.Lease.Application.TenantId,
                        LandlordId = c.Lease.Application.Property.LandlordId
                    })
                    .FirstOrDefaultAsync(ct);

                if (complaintInfo == null)
                {
                    throw new NotFoundException("Referenced complaint was not found.");
                }

                if (complaintInfo.Status == "Resolved")
                {
                    throw new BadRequestException("Cannot issue a penalty or ban from a resolved complaint.");
                }

                var filedByTenant = complaintInfo.FiledBy.Equals("Tenant", StringComparison.OrdinalIgnoreCase);

                int expectedAccusedUserId;
                if (filedByTenant)
                {
                    expectedAccusedUserId = complaintInfo.LandlordId;
                }
                else
                {
                    expectedAccusedUserId = complaintInfo.TenantId;
                }

                if (targetUser.UserId != expectedAccusedUserId)
                {
                    throw new BadRequestException("A complaint-linked penalty can only be issued against the party the complaint was filed against.");
                }

                // Strict directional financial action enforcement
                if (filedByTenant)
                {
                    if (invoiceAction == "AddTenantInvoice" || dto.NewInvoiceDueDate.HasValue)
                    {
                        throw new BadRequestException(
                            "Adding a new tenant invoice is only allowed when the complaint was filed by a Landlord against a Tenant.");
                    }

                    complaintFiledBy = "Tenant";
                }
                else
                {
                    if (invoiceAction == "DecreaseTenantInvoice"
                        || invoiceAction == "LandlordExpense"
                        || dto.TargetInvoiceId.HasValue)
                    {
                        throw new BadRequestException(
                            "Decreasing a tenant invoice or charging landlord expenses is only allowed when the complaint was filed by a Tenant against a Landlord.");
                    }

                    complaintFiledBy = "Landlord";
                }

                complaintLeaseId = complaintInfo.LeaseId;
                complaintTenantId = complaintInfo.TenantId;

                // Enforce Option A (Penalty Only => Amount = 0) vs Option B (Financial Action => Amount > 0)
                if (invoiceAction == "None")
                {
                    if (dto.Amount != 0m)
                    {
                        throw new BadRequestException("A non-financial 'Penalty Only' complaint record must have Amount = 0.");
                    }

                    penaltyType = "Addition";
                }
                else if (invoiceAction == "DecreaseTenantInvoice")
                {
                    penaltyType = "Deduction";
                }
                else
                {
                    // LandlordExpense or AddTenantInvoice
                    penaltyType = "Addition";
                }
            }
            else if (dto.Amount == 0m)
            {
                // Direct non-financial warning/notice
                penaltyType = "Addition";
            }

            var now = AppClock.LocalNowSeconds;
            var today = AppClock.LocalToday;

            // Pre-validate financial action fields before opening transaction
            if (invoiceAction == "DecreaseTenantInvoice")
            {
                if (!dto.TargetInvoiceId.HasValue || dto.TargetInvoiceId.Value <= 0)
                {
                    throw new BadRequestException("Please select an unpaid tenant invoice to decrease.");
                }

                if (dto.Amount < 0.01m || dto.Amount > 1_000_000m)
                {
                    throw new BadRequestException("Decrease amount must be between 0.01 and 1,000,000 EGP.");
                }
            }
            else if (invoiceAction == "LandlordExpense")
            {
                if (dto.Amount < 0.01m || dto.Amount > 1_000_000m)
                {
                    throw new BadRequestException("Landlord charge amount must be between 0.01 and 1,000,000 EGP.");
                }
            }
            else if (invoiceAction == "AddTenantInvoice")
            {
                if (dto.Amount < 0.01m || dto.Amount > 1_000_000m)
                {
                    throw new BadRequestException("New invoice amount must be between 0.01 and 1,000,000 EGP.");
                }

                if (!complaintLeaseId.HasValue || complaintLeaseId.Value <= 0)
                {
                    throw new BadRequestException("Cannot create a tenant invoice because this complaint is not linked to a valid lease.");
                }

                if (dto.NewInvoiceDueDate.HasValue && dto.NewInvoiceDueDate.Value < today)
                {
                    throw new BadRequestException("New invoice due date cannot be earlier than today.");
                }
            }

            await using var tx = await _context.Database.BeginTransactionAsync(ct);

            Penalty penalty;

            if (targetUser.IsTenant)
            {
                int? linkedInvoiceId = null;
                var finalReason = cleanedReason;

                // Case 2: Complaint Filed by Landlord against Tenant -> Option B: AddTenantInvoice
                if (invoiceAction == "AddTenantInvoice" && complaintFiledBy == "Landlord")
                {
                    var dueDate = dto.NewInvoiceDueDate ?? today.AddDays(dto.DueDays);
                    var newInvoice = new Invoice
                    {
                        LeaseId = complaintLeaseId!.Value,
                        IssueDate = today,
                        DueDate = dueDate,
                        AmountToPay = dto.Amount,
                        Type = "Penalty Adjustment",
                        Status = "Unpaid"
                    };

                    _context.Invoices.Add(newInvoice);
                    await _context.SaveChangesAsync(ct);
                    linkedInvoiceId = newInvoice.InvoiceId;

                    var invoiceDesc = dto.NewInvoiceDescription?.Trim();
                    string auditTag;
                    if (!string.IsNullOrWhiteSpace(invoiceDesc))
                    {
                        auditTag = $" [Added Tenant Invoice: +{dto.Amount:N2} EGP — {invoiceDesc}]";
                    }
                    else
                    {
                        auditTag = $" [Added Tenant Invoice: +{dto.Amount:N2} EGP, Due {dueDate:yyyy-MM-dd}]";
                    }

                    finalReason = AppendAuditTag(cleanedReason, auditTag, 300);
                }

                penalty = new Penalty
                {
                    TenantId = targetUser.UserId,
                    LandlordId = null,
                    InvoiceId = linkedInvoiceId,
                    ComplaintId = dto.ComplaintId,
                    AdminId = adminId,
                    Type = penaltyType,
                    Amount = dto.Amount,
                    Reason = finalReason,
                    IssuedAt = now,
                    IsPermanentBan = false,
                    BanStartAt = null,
                    BanEndAt = null,
                    BanStatus = null,
                    BanLiftedAt = null,
                    BanLiftedBy = null
                };

                _context.Penalties.Add(penalty);
                await _context.SaveChangesAsync(ct);
            }
            else
            {
                // Target is Landlord.
                // Case 1A: Complaint Filed by Tenant against Landlord -> DecreaseTenantInvoice (no Landlord Expense)
                // Case 1B: Complaint Filed by Tenant against Landlord -> LandlordExpense (Expenses category = 'Other')
                // Option A: Penalty Only -> Amount = 0, no invoice change, no Landlord Expense
                var finalReason = cleanedReason;

                if (invoiceAction == "DecreaseTenantInvoice" && complaintFiledBy == "Tenant")
                {
                    var targetInvoiceId = dto.TargetInvoiceId!.Value;
                    var decreaseAmount = dto.Amount;

                    await _context.Database.ExecuteSqlRawAsync(
                        "SELECT [Invoice_ID] FROM [dbo].[Invoices] WITH (UPDLOCK, HOLDLOCK) WHERE [Invoice_ID] = @InvoiceId",
                        new object[] { new SqlParameter("@InvoiceId", SqlDbType.Int) { Value = targetInvoiceId } },
                        ct);

                    var invoice = await _context.Invoices
                        .Include(i => i.Lease)
                            .ThenInclude(l => l.Application)
                        .Include(i => i.RentPayments)
                        .FirstOrDefaultAsync(i => i.InvoiceId == targetInvoiceId, ct);

                    if (invoice == null)
                    {
                        throw new NotFoundException("Selected tenant invoice was not found.");
                    }

                    if (invoice.Lease.Application.TenantId != complaintTenantId!.Value)
                    {
                        throw new BadRequestException("The selected invoice does not belong to the complainant tenant of this complaint.");
                    }

                    if (invoice.Status == "Cancelled")
                    {
                        throw new BadRequestException("Cannot decrease a cancelled invoice.");
                    }

                    var completedPaid = invoice.RentPayments
                        .Where(p => p.Status == "Completed")
                        .Sum(p => p.AmountPaid);

                    var remainingBalance = invoice.AmountToPay - completedPaid;

                    if (invoice.Status == "Paid" || remainingBalance <= 0m)
                    {
                        throw new BadRequestException("Cannot decrease a fully paid invoice.");
                    }

                    if (decreaseAmount > remainingBalance)
                    {
                        throw new BadRequestException(
                            $"Decrease amount ({decreaseAmount:N2} EGP) cannot exceed the remaining unpaid balance ({remainingBalance:N2} EGP).");
                    }

                    invoice.AmountToPay -= decreaseAmount;
                    var newRemaining = invoice.AmountToPay - completedPaid;
                    invoice.Status = ComputeRemainingInvoiceStatus(newRemaining, completedPaid, invoice.DueDate, today);

                    var auditTag = $" [Tenant Invoice Decreased ({invoice.Type}, Due {invoice.DueDate:yyyy-MM-dd}): -{decreaseAmount:N2} EGP]";
                    finalReason = AppendAuditTag(cleanedReason, auditTag, 300);
                }

                // Strict accounting separation: Landlord penalties always keep InvoiceId = NULL (CK_Penalty_Invoice_TenantOnly).
                penalty = new Penalty
                {
                    TenantId = null,
                    LandlordId = targetUser.UserId,
                    InvoiceId = null,
                    ComplaintId = dto.ComplaintId,
                    AdminId = adminId,
                    Type = penaltyType,
                    Amount = dto.Amount,
                    Reason = finalReason,
                    IssuedAt = now,
                    IsPermanentBan = false,
                    BanStartAt = null,
                    BanEndAt = null,
                    BanStatus = null,
                    BanLiftedAt = null,
                    BanLiftedBy = null
                };

                _context.Penalties.Add(penalty);
                await _context.SaveChangesAsync(ct);

                // Create read-only Landlord Expense ONLY for:
                // - Complaint-linked LandlordExpense -> Category = "Other" (linked via PenaltyId, audit-locked)
                // - Direct Landlord Addition with Amount > 0 -> Category = "Penalty" (linked via PenaltyId, audit-locked)
                // Never create an Expense for Penalty Only (Amount = 0) or DecreaseTenantInvoice.
                if (invoiceAction == "LandlordExpense" && complaintFiledBy == "Tenant")
                {
                    var expenseDescription = $"Complaint penalty charge: {finalReason}";
                    if (expenseDescription.Length > 500)
                    {
                        expenseDescription = expenseDescription.Substring(0, 500);
                    }

                    _context.Expenses.Add(new Expense
                    {
                        LandlordId = targetUser.UserId,
                        Category = "Other",
                        PenaltyId = penalty.PenaltyId,
                        OrderId = null,
                        MaintenanceReqId = null,
                        ExpenseDate = today,
                        Amount = dto.Amount,
                        Description = expenseDescription
                    });

                    await _context.SaveChangesAsync(ct);
                }
                else if (!dto.ComplaintId.HasValue && penaltyType == "Addition" && dto.Amount > 0m)
                {
                    var expenseDescription = $"Admin penalty: {finalReason}";
                    if (expenseDescription.Length > 500)
                    {
                        expenseDescription = expenseDescription.Substring(0, 500);
                    }

                    _context.Expenses.Add(new Expense
                    {
                        LandlordId = targetUser.UserId,
                        Category = "Penalty",
                        PenaltyId = penalty.PenaltyId,
                        OrderId = null,
                        MaintenanceReqId = null,
                        ExpenseDate = today,
                        Amount = dto.Amount,
                        Description = expenseDescription
                    });

                    await _context.SaveChangesAsync(ct);
                }
            }

            await tx.CommitAsync(ct);

            _logger.LogInformation(
                "Admin {AdminId} issued {PenaltyType} penalty {PenaltyId} ({Amount} EGP, InvoiceAction={InvoiceAction}) to User {TargetUserId}.",
                adminId,
                penaltyType,
                penalty.PenaltyId,
                dto.Amount,
                invoiceAction,
                targetUser.UserId);

            return await LoadPenaltyByIdAsync(penalty.PenaltyId, ct);
        }

        public async Task<PagedResult<PenaltyItemDto>> GetAdminPenaltiesAsync(
            string? recipientRole = null,
            string? type = null,
            string? source = null,
            string? search = null,
            int page = 1,
            int pageSize = 20,
            CancellationToken ct = default)
        {
            var safePage = Math.Max(1, page);
            var safePageSize = Math.Clamp(pageSize, 1, PaginationParams.MaxPageSize);

            var query = _context.Penalties
                .AsNoTracking()
                .AsQueryable();

            if (!string.IsNullOrWhiteSpace(recipientRole))
            {
                var trimmedRole = recipientRole.Trim();
                if (trimmedRole.Equals("Tenant", StringComparison.OrdinalIgnoreCase))
                {
                    query = query.Where(p => p.TenantId != null);
                }
                else if (trimmedRole.Equals("Landlord", StringComparison.OrdinalIgnoreCase))
                {
                    query = query.Where(p => p.LandlordId != null);
                }
                else
                {
                    throw new BadRequestException("Recipient role filter must be 'Tenant' or 'Landlord'.");
                }
            }

            if (!string.IsNullOrWhiteSpace(type))
            {
                var trimmedType = type.Trim();
                if (trimmedType.Equals("Addition", StringComparison.OrdinalIgnoreCase))
                {
                    query = query.Where(p => p.Type == "Addition");
                }
                else if (trimmedType.Equals("Deduction", StringComparison.OrdinalIgnoreCase))
                {
                    query = query.Where(p => p.Type == "Deduction");
                }
                else if (trimmedType.Equals("Ban", StringComparison.OrdinalIgnoreCase))
                {
                    query = query.Where(p => p.Type == "Ban");
                }
                else
                {
                    throw new BadRequestException("Penalty type filter must be 'Addition', 'Deduction', or 'Ban'.");
                }
            }

            if (!string.IsNullOrWhiteSpace(source))
            {
                var trimmedSource = source.Trim();
                if (trimmedSource.Equals("Direct", StringComparison.OrdinalIgnoreCase))
                {
                    query = query.Where(p => p.ComplaintId == null);
                }
                else if (trimmedSource.Equals("Complaint", StringComparison.OrdinalIgnoreCase))
                {
                    query = query.Where(p => p.ComplaintId != null);
                }
                else
                {
                    throw new BadRequestException("Source filter must be 'Direct' or 'Complaint'.");
                }
            }

            var searchTokens = SearchQueryHelper.Tokenize(search);
            foreach (var rawToken in searchTokens)
            {
                var token = rawToken;
                query = query.Where(p =>
                    (p.Reason != null && p.Reason.ToLower().Contains(token))
                    || (p.Tenant != null && (
                        (p.Tenant.User.Fname + " " + p.Tenant.User.Lname).ToLower().Contains(token)
                        || p.Tenant.User.Fname.ToLower().Contains(token)
                        || p.Tenant.User.Lname.ToLower().Contains(token)
                        || p.Tenant.User.UserName.ToLower().Contains(token)
                        || p.Tenant.User.Email.ToLower().Contains(token)))
                    || (p.Landlord != null && (
                        (p.Landlord.User.Fname + " " + p.Landlord.User.Lname).ToLower().Contains(token)
                        || p.Landlord.User.Fname.ToLower().Contains(token)
                        || p.Landlord.User.Lname.ToLower().Contains(token)
                        || p.Landlord.User.UserName.ToLower().Contains(token)
                        || p.Landlord.User.Email.ToLower().Contains(token)))
                    || (p.Admin.User.Fname + " " + p.Admin.User.Lname).ToLower().Contains(token)
                    || p.Admin.User.Fname.ToLower().Contains(token)
                    || p.Admin.User.Lname.ToLower().Contains(token)
                    || p.Admin.User.UserName.ToLower().Contains(token));
            }

            var totalCount = await query.CountAsync(ct);
            var rawItems = await QueryPenaltyRows(query)
                .OrderByDescending(p => p.IssuedAt)
                .ThenByDescending(p => p.PenaltyId)
                .Skip((safePage - 1) * safePageSize)
                .Take(safePageSize)
                .ToListAsync(ct);

            var mappedItems = new List<PenaltyItemDto>();
            foreach (var row in rawItems)
            {
                mappedItems.Add(MapPenaltyDto(row));
            }

            return PagedResult<PenaltyItemDto>.Create(mappedItems, totalCount, safePage, safePageSize);
        }

        public async Task<PagedResult<PenaltyItemDto>> GetMyPenaltiesAsync(
            int callerUserId,
            string callerRole,
            PaginationParams paging,
            CancellationToken ct = default)
        {
            IQueryable<Penalty> query = _context.Penalties.AsNoTracking();

            if (callerRole.Equals("Tenant", StringComparison.OrdinalIgnoreCase))
            {
                query = query.Where(p => p.TenantId == callerUserId);
            }
            else if (callerRole.Equals("Landlord", StringComparison.OrdinalIgnoreCase))
            {
                query = query.Where(p => p.LandlordId == callerUserId);
            }
            else
            {
                throw new ForbiddenException("Only Tenants and Landlords can view personal penalties.");
            }

            var totalCount = await query.CountAsync(ct);
            var rawItems = await QueryPenaltyRows(query)
                .OrderByDescending(p => p.IssuedAt)
                .ThenByDescending(p => p.PenaltyId)
                .Skip(paging.Skip)
                .Take(paging.PageSize)
                .ToListAsync(ct);

            var mappedItems = new List<PenaltyItemDto>();
            foreach (var row in rawItems)
            {
                mappedItems.Add(MapPenaltyDto(row));
            }

            return PagedResult<PenaltyItemDto>.Create(mappedItems, totalCount, paging.PageNumber, paging.PageSize);
        }

        public async Task<TenantPenaltyTargetsDto> GetTenantPenaltyTargetsAsync(int tenantId, CancellationToken ct = default)
        {
            var tenant = await _context.Tenants
                .AsNoTracking()
                .Where(t => t.UserId == tenantId)
                .Select(t => new
                {
                    t.UserId,
                    FullName = t.User.Fname + " " + t.User.Lname
                })
                .FirstOrDefaultAsync(ct);

            if (tenant == null)
            {
                throw new NotFoundException("Tenant not found.");
            }

            // Return ONLY unpaid / not-fully-paid invoices (balanceDue > 0, excluding Paid and Cancelled)
            var invoices = await _context.Invoices
                .AsNoTracking()
                .Where(i =>
                    i.Lease.Application.TenantId == tenantId
                    && i.Status != "Cancelled"
                    && i.Status != "Paid")
                .Select(i => new TenantPenaltyInvoiceOptionDto
                {
                    InvoiceId = i.InvoiceId,
                    LeaseId = i.LeaseId,
                    PropertyAddress = i.Lease.Application.Property.Address,
                    District = i.Lease.Application.Property.District,
                    Type = i.Type,
                    Status = i.Status,
                    IssueDate = i.IssueDate,
                    DueDate = i.DueDate,
                    AmountToPay = i.AmountToPay,
                    PaidAmount = i.RentPayments
                        .Where(p => p.Status == "Completed")
                        .Sum(p => (decimal?)p.AmountPaid) ?? 0m,
                    BalanceDue = i.AmountToPay - (i.RentPayments
                        .Where(p => p.Status == "Completed")
                        .Sum(p => (decimal?)p.AmountPaid) ?? 0m)
                })
                .Where(i => i.BalanceDue > 0m)
                .OrderBy(i => i.DueDate)
                .ThenBy(i => i.InvoiceId)
                .Take(100)
                .ToListAsync(ct);

            var leases = await _context.LeaseContracts
                .AsNoTracking()
                .Where(l => l.Application.TenantId == tenantId)
                .OrderByDescending(l => l.Status == "Active" || l.Status == "Pending Termination")
                .ThenByDescending(l => l.StartDate)
                .Take(100)
                .Select(l => new TenantPenaltyLeaseOptionDto
                {
                    LeaseId = l.LeaseId,
                    PropertyAddress = l.Application.Property.Address,
                    District = l.Application.Property.District,
                    Status = l.Status,
                    StartDate = l.StartDate,
                    EndDate = l.EndDate
                })
                .ToListAsync(ct);

            return new TenantPenaltyTargetsDto
            {
                TenantId = tenant.UserId,
                TenantName = tenant.FullName,
                Invoices = invoices,
                Leases = leases
            };
        }

        private static string NormalizeInvoiceAction(string? rawAction)
        {
            if (string.IsNullOrWhiteSpace(rawAction))
            {
                return "None";
            }

            var trimmed = rawAction.Trim();
            if (trimmed.Equals("None", StringComparison.OrdinalIgnoreCase))
            {
                return "None";
            }

            if (trimmed.Equals("DecreaseTenantInvoice", StringComparison.OrdinalIgnoreCase))
            {
                return "DecreaseTenantInvoice";
            }

            if (trimmed.Equals("LandlordExpense", StringComparison.OrdinalIgnoreCase))
            {
                return "LandlordExpense";
            }

            if (trimmed.Equals("AddTenantInvoice", StringComparison.OrdinalIgnoreCase))
            {
                return "AddTenantInvoice";
            }

            throw new BadRequestException(
                "Invalid financial action. Allowed values: 'None', 'DecreaseTenantInvoice', 'LandlordExpense', or 'AddTenantInvoice'.");
        }

        private static string AppendAuditTag(string baseReason, string tag, int maxLength)
        {
            if (baseReason.Length + tag.Length <= maxLength)
            {
                return baseReason + tag;
            }

            var maxBase = Math.Max(0, maxLength - tag.Length);
            if (maxBase == 0)
            {
                return tag.Substring(0, Math.Min(tag.Length, maxLength));
            }

            return baseReason.Substring(0, maxBase).TrimEnd() + tag;
        }

        private async Task<PenaltyItemDto> LoadPenaltyByIdAsync(int penaltyId, CancellationToken ct)
        {
            var penaltyQuery = _context.Penalties
                .AsNoTracking()
                .Where(p => p.PenaltyId == penaltyId);

            var row = await QueryPenaltyRows(penaltyQuery).FirstOrDefaultAsync(ct);
            if (row == null)
            {
                throw new NotFoundException("Penalty not found.");
            }

            return MapPenaltyDto(row);
        }

        private sealed class PenaltyRow
        {
            public int PenaltyId { get; set; }
            public int? ComplaintId { get; set; }
            public string? ComplaintPropertyAddress { get; set; }
            public string? ComplaintDescription { get; set; }
            public int? InvoiceId { get; set; }
            public string? InvoicePropertyAddress { get; set; }
            public string? InvoiceType { get; set; }
            public decimal? InvoiceAmount { get; set; }
            public int? TenantId { get; set; }
            public string? TenantName { get; set; }
            public int? LandlordId { get; set; }
            public string? LandlordName { get; set; }
            public int AdminId { get; set; }
            public string AdminName { get; set; } = string.Empty;
            public string Type { get; set; } = string.Empty;
            public decimal Amount { get; set; }
            public string? Reason { get; set; }
            public DateTime IssuedAt { get; set; }
            public DateTime? BanStartAt { get; set; }
            public DateTime? BanEndAt { get; set; }
            public bool IsPermanentBan { get; set; }
            public string? BanStatus { get; set; }
            public DateTime? BanLiftedAt { get; set; }
            public string? BanLiftedByName { get; set; }
            public int? ExpenseId { get; set; }
            public string? ExpenseCategory { get; set; }
        }

        private static IQueryable<PenaltyRow> QueryPenaltyRows(IQueryable<Penalty> query)
        {
            return query.Select(p => new PenaltyRow
            {
                PenaltyId = p.PenaltyId,
                ComplaintId = p.ComplaintId,
                ComplaintPropertyAddress = p.Complaint != null ? p.Complaint.Lease.Application.Property.Address : null,
                ComplaintDescription = p.Complaint != null ? p.Complaint.Description : null,
                InvoiceId = p.InvoiceId,
                InvoicePropertyAddress = p.Invoice != null ? p.Invoice.Lease.Application.Property.Address : null,
                InvoiceType = p.Invoice != null ? p.Invoice.Type : null,
                InvoiceAmount = p.Invoice != null ? p.Invoice.AmountToPay : null,
                TenantId = p.TenantId,
                TenantName = p.Tenant != null ? p.Tenant.User.Fname + " " + p.Tenant.User.Lname : null,
                LandlordId = p.LandlordId,
                LandlordName = p.Landlord != null ? p.Landlord.User.Fname + " " + p.Landlord.User.Lname : null,
                AdminId = p.AdminId,
                AdminName = p.Admin.User.Fname + " " + p.Admin.User.Lname,
                Type = p.Type,
                Amount = p.Amount,
                Reason = p.Reason,
                IssuedAt = p.IssuedAt,
                BanStartAt = p.BanStartAt,
                BanEndAt = p.BanEndAt,
                IsPermanentBan = p.IsPermanentBan,
                BanStatus = p.BanStatus,
                BanLiftedAt = p.BanLiftedAt,
                BanLiftedByName = p.BanLiftedByNavigation != null
                    ? p.BanLiftedByNavigation.User.Fname + " " + p.BanLiftedByNavigation.User.Lname
                    : null,
                ExpenseId = p.Expense != null ? p.Expense.ExpenseId : null,
                ExpenseCategory = p.Expense != null ? p.Expense.Category : null
            });
        }

        private static PenaltyItemDto MapPenaltyDto(PenaltyRow r)
        {
            string? complaintSummary = null;
            if (r.ComplaintId.HasValue && r.ComplaintPropertyAddress != null)
            {
                var shortDesc = r.ComplaintDescription ?? string.Empty;
                if (shortDesc.Length > 70)
                {
                    shortDesc = shortDesc.Substring(0, 70) + "...";
                }

                complaintSummary = $"{r.ComplaintPropertyAddress} — {shortDesc}";
            }

            string? invoiceSummary = null;
            if (r.InvoiceId.HasValue && r.InvoicePropertyAddress != null)
            {
                invoiceSummary = $"{r.InvoicePropertyAddress} ({r.InvoiceType} · {r.InvoiceAmount:N2} EGP)";
            }

            var isTenant = r.TenantId.HasValue;

            int recipientUserId;
            string recipientName;
            string recipientRole;

            if (isTenant)
            {
                recipientUserId = r.TenantId!.Value;
                recipientName = r.TenantName ?? "Unknown Tenant";
                recipientRole = "Tenant";
            }
            else
            {
                recipientUserId = r.LandlordId!.Value;
                recipientName = r.LandlordName ?? "Unknown Landlord";
                recipientRole = "Landlord";
            }

            var source = "Direct";
            if (r.ComplaintId.HasValue)
            {
                source = "Complaint";
            }

            return new PenaltyItemDto
            {
                PenaltyId = r.PenaltyId,
                ComplaintId = r.ComplaintId,
                ComplaintSummary = complaintSummary,
                InvoiceId = r.InvoiceId,
                InvoiceSummary = invoiceSummary,
                TenantId = r.TenantId,
                LandlordId = r.LandlordId,
                RecipientUserId = recipientUserId,
                RecipientName = recipientName,
                RecipientRole = recipientRole,
                AdminId = r.AdminId,
                AdminName = r.AdminName,
                Source = source,
                Type = r.Type,
                Amount = r.Amount,
                Reason = r.Reason,
                IssuedAt = r.IssuedAt,
                BanStartAt = r.BanStartAt,
                BanEndAt = r.BanEndAt,
                IsPermanentBan = r.IsPermanentBan,
                BanStatus = r.BanStatus,
                BanLiftedAt = r.BanLiftedAt,
                BanLiftedByName = r.BanLiftedByName,
                ExpenseId = r.ExpenseId,
                ExpenseCategory = r.ExpenseCategory
            };
        }
    }
}

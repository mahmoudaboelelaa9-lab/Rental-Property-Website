using Microsoft.EntityFrameworkCore;
using Rental_Property_website.Data;
using Rental_Property_website.DTOs.Common;
using Rental_Property_website.DTOs.Governance;
using Rental_Property_website.Exceptions;
using Rental_Property_website.Models;
using Rental_Property_website.Services.Interfaces;

namespace Rental_Property_website.Services.Implementations;

public class PenaltyService : IPenaltyService
{
    private readonly AppDbContext _context;
    private readonly IAdminInvoiceService _adminInvoiceService;
    private readonly ILogger<PenaltyService> _logger;

    public PenaltyService(
        AppDbContext context,
        IAdminInvoiceService adminInvoiceService,
        ILogger<PenaltyService> logger)
    {
        _context = context;
        _adminInvoiceService = adminInvoiceService;
        _logger = logger;
    }

    public async Task<PenaltyItemDto> CreatePenaltyAsync(int adminId, CreatePenaltyDto dto, CancellationToken ct = default)
    {
        if (!await _context.Admins.AsNoTracking().AnyAsync(a => a.UserId == adminId, ct))
            throw new ForbiddenException("Access denied. Only admins can issue penalties.");

        var rawType = dto.Type?.Trim() ?? string.Empty;
        var penaltyType = rawType.Equals("Addition", StringComparison.OrdinalIgnoreCase)
            ? "Addition"
            : rawType.Equals("Deduction", StringComparison.OrdinalIgnoreCase)
                ? "Deduction"
                : throw new BadRequestException("Financial penalty type must be 'Addition' or 'Deduction'. Use the Bans endpoint for bans.");

        if (dto.Amount < 0.01m || dto.Amount > 1000000m)
            throw new BadRequestException("Penalty amount must be between 0.01 and 1,000,000 EGP.");

        var cleanedReason = dto.Reason?.Trim() ?? string.Empty;
        if (cleanedReason.Length < 3 || cleanedReason.Length > 300)
            throw new BadRequestException("Penalty reason must be between 3 and 300 characters.");

        if (dto.DueDays < 0 || dto.DueDays > 365)
            throw new BadRequestException("Due days must be between 0 and 365.");

        if (dto.TenantId.HasValue && dto.LandlordId.HasValue)
            throw new BadRequestException("A penalty must target either a Tenant or a Landlord, never both.");

        var targetUserId = dto.RecipientUserId ?? dto.TenantId ?? dto.LandlordId;
        if (!targetUserId.HasValue || targetUserId.Value <= 0)
            throw new BadRequestException("A valid Tenant or Landlord recipient must be specified.");

        if (dto.TenantId.HasValue && dto.TenantId.Value != targetUserId.Value)
            throw new BadRequestException("RecipientUserId does not match TenantId.");

        if (dto.LandlordId.HasValue && dto.LandlordId.Value != targetUserId.Value)
            throw new BadRequestException("RecipientUserId does not match LandlordId.");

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
            throw new NotFoundException("Target user was not found.");

        if (targetUser.IsAdmin)
            throw new BadRequestException("Administrator accounts cannot receive penalties.");

        if (!targetUser.IsTenant && !targetUser.IsLandlord)
            throw new BadRequestException("Target user must be a Tenant or a Landlord.");

        if (dto.TenantId.HasValue && !targetUser.IsTenant)
            throw new BadRequestException("Specified TenantId does not belong to a Tenant account.");

        if (dto.LandlordId.HasValue && !targetUser.IsLandlord)
            throw new BadRequestException("Specified LandlordId does not belong to a Landlord account.");

        if (dto.ComplaintId.HasValue)
        {
            var complaintInfo = await _context.Complaints
                .AsNoTracking()
                .Where(c => c.ComplaintId == dto.ComplaintId.Value)
                .Select(c => new
                {
                    c.Status,
                    c.FiledBy,
                    TenantId = c.Lease.Application.TenantId,
                    LandlordId = c.Lease.Application.Property.LandlordId
                })
                .FirstOrDefaultAsync(ct);

            if (complaintInfo == null)
                throw new NotFoundException("Referenced complaint was not found.");

            if (complaintInfo.Status == "Resolved")
                throw new BadRequestException("Cannot issue a penalty or ban from a resolved complaint.");

            var expectedAccusedUserId = complaintInfo.FiledBy.Equals("Tenant", StringComparison.OrdinalIgnoreCase)
                ? complaintInfo.LandlordId
                : complaintInfo.TenantId;

            if (targetUser.UserId != expectedAccusedUserId)
                throw new BadRequestException("A complaint-linked penalty can only be issued against the party the complaint was filed against.");
        }

        await using var tx = await _context.Database.BeginTransactionAsync(ct);

        var now = AppClock.LocalNowSeconds;
        var today = AppClock.LocalToday;
        Penalty penalty;

        if (targetUser.IsTenant)
        {
            int? linkedInvoiceId = null;

            if (dto.ApplyToInvoice)
            {
                if (dto.InvoiceId.HasValue)
                {
                    var invoiceOwnerTenantId = await _context.Invoices
                        .AsNoTracking()
                        .Where(i => i.InvoiceId == dto.InvoiceId.Value)
                        .Select(i => (int?)i.Lease.Application.TenantId)
                        .FirstOrDefaultAsync(ct);

                    if (!invoiceOwnerTenantId.HasValue)
                        throw new NotFoundException("Selected invoice was not found.");

                    if (invoiceOwnerTenantId.Value != targetUser.UserId)
                        throw new BadRequestException("The selected invoice does not belong to this tenant.");

                    var signedAdjustment = penaltyType == "Addition" ? dto.Amount : -dto.Amount;

                    // Reuse Module 5's atomic adjustment helper inside our ambient transaction without duplicating Penalty rows.
                    await _adminInvoiceService.AdjustInvoiceInternalAsync(
                        dto.InvoiceId.Value,
                        adminId,
                        signedAdjustment,
                        cleanedReason,
                        dto.ComplaintId,
                        recordPenalty: false,
                        ct);

                    linkedInvoiceId = dto.InvoiceId.Value;
                }
                else if (penaltyType == "Addition")
                {
                    int resolvedLeaseId;
                    if (dto.LeaseId.HasValue)
                    {
                        var leaseBelongsToTenant = await _context.LeaseContracts
                            .AsNoTracking()
                            .AnyAsync(l => l.LeaseId == dto.LeaseId.Value && l.Application.TenantId == targetUser.UserId, ct);

                        if (!leaseBelongsToTenant)
                            throw new BadRequestException("The selected lease does not belong to this tenant.");

                        resolvedLeaseId = dto.LeaseId.Value;
                    }
                    else
                    {
                        var latestLeaseId = await _context.LeaseContracts
                            .AsNoTracking()
                            .Where(l => l.Application.TenantId == targetUser.UserId)
                            .OrderByDescending(l => l.Status == "Active" || l.Status == "Pending Termination")
                            .ThenByDescending(l => l.StartDate)
                            .ThenByDescending(l => l.LeaseId)
                            .Select(l => (int?)l.LeaseId)
                            .FirstOrDefaultAsync(ct);

                        if (!latestLeaseId.HasValue)
                            throw new BadRequestException("Cannot generate a Penalty Adjustment invoice because this tenant has no lease contracts.");

                        resolvedLeaseId = latestLeaseId.Value;
                    }

                    var penaltyInvoice = new Invoice
                    {
                        LeaseId = resolvedLeaseId,
                        IssueDate = today,
                        DueDate = today.AddDays(dto.DueDays),
                        AmountToPay = dto.Amount,
                        OriginalAmount = dto.Amount,
                        AdjustmentTotal = 0m,
                        Type = "Penalty Adjustment",
                        Status = "Unpaid",
                        LastAdjustedBy = null,
                        LastAdjustedAt = null,
                        AdjustmentNotes = null
                    };

                    _context.Invoices.Add(penaltyInvoice);
                    await _context.SaveChangesAsync(ct);
                    linkedInvoiceId = penaltyInvoice.InvoiceId;
                }
                else
                {
                    throw new BadRequestException("Please select an existing tenant invoice to apply this deduction.");
                }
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
                Reason = cleanedReason,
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
            // Strict Separation: Landlords NEVER have Invoices; Addition penalties record into Expenses.
            if (dto.ApplyToInvoice || dto.InvoiceId.HasValue)
                throw new BadRequestException("Invoices are strictly for Tenants only and cannot be applied to a Landlord penalty.");

            penalty = new Penalty
            {
                TenantId = null,
                LandlordId = targetUser.UserId,
                InvoiceId = null,
                ComplaintId = dto.ComplaintId,
                AdminId = adminId,
                Type = penaltyType,
                Amount = dto.Amount,
                Reason = cleanedReason,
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

            if (penaltyType == "Addition")
            {
                var expenseDescription = $"Admin penalty: {cleanedReason}";
                if (expenseDescription.Length > 500)
                    expenseDescription = expenseDescription[..500];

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
            "Admin {AdminId} issued {PenaltyType} penalty {PenaltyId} ({Amount} EGP) to User {TargetUserId}.",
            adminId,
            penaltyType,
            penalty.PenaltyId,
            dto.Amount,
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

        var query = _context.Penalties.AsNoTracking().AsQueryable();

        if (!string.IsNullOrWhiteSpace(recipientRole))
        {
            var r = recipientRole.Trim();
            if (r.Equals("Tenant", StringComparison.OrdinalIgnoreCase))
                query = query.Where(p => p.TenantId != null);
            else if (r.Equals("Landlord", StringComparison.OrdinalIgnoreCase))
                query = query.Where(p => p.LandlordId != null);
            else
                throw new BadRequestException("Recipient role filter must be 'Tenant' or 'Landlord'.");
        }

        if (!string.IsNullOrWhiteSpace(type))
        {
            var t = type.Trim();
            if (t.Equals("Addition", StringComparison.OrdinalIgnoreCase))
                query = query.Where(p => p.Type == "Addition");
            else if (t.Equals("Deduction", StringComparison.OrdinalIgnoreCase))
                query = query.Where(p => p.Type == "Deduction");
            else if (t.Equals("Ban", StringComparison.OrdinalIgnoreCase))
                query = query.Where(p => p.Type == "Ban");
            else
                throw new BadRequestException("Penalty type filter must be 'Addition', 'Deduction', or 'Ban'.");
        }

        if (!string.IsNullOrWhiteSpace(source))
        {
            var src = source.Trim();
            if (src.Equals("Direct", StringComparison.OrdinalIgnoreCase))
                query = query.Where(p => p.ComplaintId == null);
            else if (src.Equals("Complaint", StringComparison.OrdinalIgnoreCase))
                query = query.Where(p => p.ComplaintId != null);
            else
                throw new BadRequestException("Source filter must be 'Direct' or 'Complaint'.");
        }

        var searchTokens = SearchQueryHelper.Tokenize(search);
        foreach (var rawToken in searchTokens)
        {
            var token = rawToken;
            query = query.Where(p =>
                (p.Reason != null && p.Reason.ToLower().Contains(token)) ||
                (p.Tenant != null && (
                    (p.Tenant.User.Fname + " " + p.Tenant.User.Lname).ToLower().Contains(token) ||
                    p.Tenant.User.Fname.ToLower().Contains(token) ||
                    p.Tenant.User.Lname.ToLower().Contains(token) ||
                    p.Tenant.User.UserName.ToLower().Contains(token) ||
                    p.Tenant.User.Email.ToLower().Contains(token))) ||
                (p.Landlord != null && (
                    (p.Landlord.User.Fname + " " + p.Landlord.User.Lname).ToLower().Contains(token) ||
                    p.Landlord.User.Fname.ToLower().Contains(token) ||
                    p.Landlord.User.Lname.ToLower().Contains(token) ||
                    p.Landlord.User.UserName.ToLower().Contains(token) ||
                    p.Landlord.User.Email.ToLower().Contains(token))) ||
                (p.Admin.User.Fname + " " + p.Admin.User.Lname).ToLower().Contains(token) ||
                p.Admin.User.Fname.ToLower().Contains(token) ||
                p.Admin.User.Lname.ToLower().Contains(token) ||
                p.Admin.User.UserName.ToLower().Contains(token));
        }

        var totalCount = await query.CountAsync(ct);
        var rawItems = await QueryPenaltyRows(query)
            .OrderByDescending(p => p.IssuedAt)
            .ThenByDescending(p => p.PenaltyId)
            .Skip((safePage - 1) * safePageSize)
            .Take(safePageSize)
            .ToListAsync(ct);

        return PagedResult<PenaltyItemDto>.Create(rawItems.Select(MapPenaltyDto).ToList(), totalCount, safePage, safePageSize);
    }

    public async Task<PagedResult<PenaltyItemDto>> GetMyPenaltiesAsync(
        int callerUserId,
        string callerRole,
        PaginationParams paging,
        CancellationToken ct = default)
    {
        IQueryable<Penalty> query = _context.Penalties.AsNoTracking();

        if (callerRole.Equals("Tenant", StringComparison.OrdinalIgnoreCase))
            query = query.Where(p => p.TenantId == callerUserId);
        else if (callerRole.Equals("Landlord", StringComparison.OrdinalIgnoreCase))
            query = query.Where(p => p.LandlordId == callerUserId);
        else
            throw new ForbiddenException("Only Tenants and Landlords can view personal penalties.");

        var totalCount = await query.CountAsync(ct);
        var rawItems = await QueryPenaltyRows(query)
            .OrderByDescending(p => p.IssuedAt)
            .ThenByDescending(p => p.PenaltyId)
            .Skip(paging.Skip)
            .Take(paging.PageSize)
            .ToListAsync(ct);

        return PagedResult<PenaltyItemDto>.Create(
            rawItems.Select(MapPenaltyDto).ToList(),
            totalCount,
            paging.PageNumber,
            paging.PageSize);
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
            throw new NotFoundException("Tenant not found.");

        var invoices = await _context.Invoices
            .AsNoTracking()
            .Where(i => i.Lease.Application.TenantId == tenantId && i.Status != "Cancelled")
            .OrderByDescending(i => i.DueDate)
            .ThenByDescending(i => i.InvoiceId)
            .Take(100)
            .Select(i => new TenantPenaltyInvoiceOptionDto
            {
                InvoiceId = i.InvoiceId,
                LeaseId = i.LeaseId,
                PropertyAddress = i.Lease.Application.Property.Address,
                District = i.Lease.Application.Property.District,
                Type = i.Type,
                Status = i.Status,
                DueDate = i.DueDate,
                AmountToPay = i.AmountToPay,
                BalanceDue = i.AmountToPay - (i.RentPayments
                    .Where(p => p.Status == "Completed")
                    .Sum(p => (decimal?)p.AmountPaid) ?? 0m)
            })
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

    private async Task<PenaltyItemDto> LoadPenaltyByIdAsync(int penaltyId, CancellationToken ct)
    {
        var row = await QueryPenaltyRows(_context.Penalties.AsNoTracking().Where(p => p.PenaltyId == penaltyId))
            .FirstOrDefaultAsync(ct);

        return row == null
            ? throw new NotFoundException("Penalty not found.")
            : MapPenaltyDto(row);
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
            ExpenseId = p.Expense != null ? p.Expense.ExpenseId : null
        });
    }

    private static PenaltyItemDto MapPenaltyDto(PenaltyRow r)
    {
        string? complaintSummary = null;
        if (r.ComplaintId.HasValue && r.ComplaintPropertyAddress != null)
        {
            var shortDesc = r.ComplaintDescription ?? string.Empty;
            if (shortDesc.Length > 70) shortDesc = shortDesc[..70] + "...";
            complaintSummary = $"{r.ComplaintPropertyAddress} — {shortDesc}";
        }

        string? invoiceSummary = null;
        if (r.InvoiceId.HasValue && r.InvoicePropertyAddress != null)
        {
            invoiceSummary = $"{r.InvoicePropertyAddress} ({r.InvoiceType} · {r.InvoiceAmount:N2} EGP)";
        }

        var isTenant = r.TenantId.HasValue;

        return new PenaltyItemDto
        {
            PenaltyId = r.PenaltyId,
            ComplaintId = r.ComplaintId,
            ComplaintSummary = complaintSummary,
            InvoiceId = r.InvoiceId,
            InvoiceSummary = invoiceSummary,
            TenantId = r.TenantId,
            LandlordId = r.LandlordId,
            RecipientUserId = isTenant ? r.TenantId!.Value : r.LandlordId!.Value,
            RecipientName = isTenant ? (r.TenantName ?? "Unknown Tenant") : (r.LandlordName ?? "Unknown Landlord"),
            RecipientRole = isTenant ? "Tenant" : "Landlord",
            AdminId = r.AdminId,
            AdminName = r.AdminName,
            Source = r.ComplaintId.HasValue ? "Complaint" : "Direct",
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
            ExpenseId = r.ExpenseId
        };
    }
}

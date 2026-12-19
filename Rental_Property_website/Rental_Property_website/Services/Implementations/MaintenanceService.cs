using System.Data;
using Microsoft.Data.SqlClient;
using Microsoft.EntityFrameworkCore;
using Rental_Property_website.Data;
using Rental_Property_website.DTOs.Common;
using Rental_Property_website.DTOs.Maintenance;
using Rental_Property_website.Exceptions;
using Rental_Property_website.Models;
using Rental_Property_website.Services.Interfaces;

namespace Rental_Property_website.Services.Implementations
{
    public class MaintenanceService : IMaintenanceService
    {
        private static readonly Dictionary<string, string> ValidStatuses = new Dictionary<string, string>(StringComparer.OrdinalIgnoreCase)
        {
            ["Open"] = "Open",
            ["In Progress"] = "In Progress",
            ["Resolved"] = "Resolved",
            ["Closed"] = "Closed"
        };

        private readonly AppDbContext _context;
        private readonly ILogger<MaintenanceService> _logger;

        public MaintenanceService(AppDbContext context, ILogger<MaintenanceService> logger)
        {
            _context = context;
            _logger = logger;
        }

        public async Task<List<MaintenanceLeaseOptionDto>> GetTenantActiveLeasesAsync(int tenantId, CancellationToken ct = default)
        {
            var isTenant = await _context.Tenants
                .AsNoTracking()
                .AnyAsync(t => t.UserId == tenantId, ct);

            if (!isTenant)
            {
                throw new ForbiddenException("Access denied. Only tenants can report maintenance issues.");
            }

            await LeaseLifecycleHelper.SyncExpiredLeasesAsync(_context, ct);

            return await _context.LeaseContracts
                .AsNoTracking()
                .Where(l =>
                    l.Application.TenantId == tenantId
                    && (l.Status == "Active" || l.Status == "Pending Termination"))
                .OrderByDescending(l => l.StartDate)
                .ThenByDescending(l => l.LeaseId)
                .Take(100)
                .Select(l => new MaintenanceLeaseOptionDto
                {
                    LeaseId = l.LeaseId,
                    PropertyId = l.Application.PropertyId,
                    PropertyAddress = l.Application.Property.Address,
                    District = l.Application.Property.District,
                    LandlordName = l.Application.Property.Landlord.User.Fname + " " + l.Application.Property.Landlord.User.Lname,
                    Status = l.Status,
                    StartDate = l.StartDate,
                    EndDate = l.EndDate
                })
                .ToListAsync(ct);
        }

        public async Task<MaintenanceRequestDetailDto> CreateRequestAsync(
            int tenantId,
            CreateMaintenanceRequestDto dto,
            CancellationToken ct = default)
        {
            var isTenant = await _context.Tenants
                .AsNoTracking()
                .AnyAsync(t => t.UserId == tenantId, ct);

            if (!isTenant)
            {
                throw new ForbiddenException("Access denied. Only tenants can submit maintenance requests.");
            }

            await LeaseLifecycleHelper.SyncExpiredLeasesAsync(_context, ct);

            var lease = await _context.LeaseContracts
                .AsNoTracking()
                .Where(l => l.LeaseId == dto.LeaseId)
                .Select(l => new
                {
                    l.LeaseId,
                    l.Status,
                    OwnerTenantId = l.Application.TenantId
                })
                .FirstOrDefaultAsync(ct);

            if (lease == null)
            {
                throw new NotFoundException("Lease contract not found.");
            }

            if (lease.OwnerTenantId != tenantId)
            {
                throw new ForbiddenException("Access denied. You can only submit maintenance requests on your own lease.");
            }

            if (lease.Status != "Active" && lease.Status != "Pending Termination")
            {
                throw new BadRequestException($"Maintenance requests can only be submitted on active leases (Current status: {lease.Status}).");
            }

            var description = dto.Description.Trim();
            if (description.Length < 5 || description.Length > 500)
            {
                throw new BadRequestException("Issue description must be between 5 and 500 characters.");
            }

            var req = new MaintenanceRequest
            {
                TenantId = tenantId,
                LeaseId = lease.LeaseId,
                ReportId = null,
                ItemNo = null,
                RequestDate = AppClock.LocalToday,
                Description = description,
                Status = "Open"
            };

            _context.MaintenanceRequests.Add(req);
            await _context.SaveChangesAsync(ct);

            _logger.LogInformation(
                "Tenant {TenantId} created maintenance request {ReqId} for lease {LeaseId}",
                tenantId,
                req.ReqId,
                lease.LeaseId);

            return await LoadDetailOrThrowAsync(req.ReqId, ct);
        }

        public async Task<PagedResult<MaintenanceRequestDto>> GetTenantRequestsAsync(
            int tenantId,
            string? status,
            string? search,
            PaginationParams paging,
            CancellationToken ct = default)
        {
            var isTenant = await _context.Tenants
                .AsNoTracking()
                .AnyAsync(t => t.UserId == tenantId, ct);

            if (!isTenant)
            {
                throw new ForbiddenException("Access denied. Only tenants can view tenant maintenance requests.");
            }

            var query = _context.MaintenanceRequests
                .AsNoTracking()
                .Where(m => m.TenantId == tenantId);

            query = ApplyStatusAndSearchFilters(query, status, search);

            var totalCount = await query.CountAsync(ct);
            var items = await ProjectList(query)
                .OrderByDescending(m => m.RequestDate)
                .ThenByDescending(m => m.ReqId)
                .Skip(paging.Skip)
                .Take(paging.PageSize)
                .ToListAsync(ct);

            return PagedResult<MaintenanceRequestDto>.Create(items, totalCount, paging.PageNumber, paging.PageSize);
        }

        public async Task<PagedResult<MaintenanceRequestDto>> GetLandlordRequestsAsync(
            int landlordId,
            string? status,
            int? propertyId,
            string? search,
            PaginationParams paging,
            CancellationToken ct = default)
        {
            var isLandlord = await _context.Landlords
                .AsNoTracking()
                .AnyAsync(l => l.UserId == landlordId, ct);

            if (!isLandlord)
            {
                throw new ForbiddenException("Access denied. Only landlords can view property maintenance requests.");
            }

            if (propertyId.HasValue)
            {
                var ownerId = await _context.RentalProperties
                    .AsNoTracking()
                    .Where(p => p.PropertyId == propertyId.Value)
                    .Select(p => (int?)p.LandlordId)
                    .FirstOrDefaultAsync(ct);

                if (!ownerId.HasValue)
                {
                    throw new NotFoundException("Property not found.");
                }

                if (ownerId.Value != landlordId)
                {
                    throw new ForbiddenException("Access denied. You can only filter maintenance requests for your own properties.");
                }
            }

            var query = _context.MaintenanceRequests
                .AsNoTracking()
                .Where(m => m.Lease != null && m.Lease.Application.Property.LandlordId == landlordId);

            if (propertyId.HasValue)
            {
                query = query.Where(m => m.Lease != null && m.Lease.Application.PropertyId == propertyId.Value);
            }

            query = ApplyStatusAndSearchFilters(query, status, search);

            var totalCount = await query.CountAsync(ct);
            var items = await ProjectList(query)
                .OrderByDescending(m => m.Status == "Open" || m.Status == "In Progress")
                .ThenByDescending(m => m.RequestDate)
                .ThenByDescending(m => m.ReqId)
                .Skip(paging.Skip)
                .Take(paging.PageSize)
                .ToListAsync(ct);

            return PagedResult<MaintenanceRequestDto>.Create(items, totalCount, paging.PageNumber, paging.PageSize);
        }

        public async Task<PagedResult<MaintenanceRequestDto>> GetAdminRequestsAsync(
            string? status,
            string? district,
            string? search,
            PaginationParams paging,
            CancellationToken ct = default)
        {
            var query = _context.MaintenanceRequests
                .AsNoTracking()
                .AsQueryable();

            if (!string.IsNullOrWhiteSpace(district))
            {
                var normalizedDistrict = district.Trim().ToLower();
                query = query.Where(m => m.Lease != null && m.Lease.Application.Property.District.ToLower() == normalizedDistrict);
            }

            query = ApplyStatusAndSearchFilters(query, status, search);

            var totalCount = await query.CountAsync(ct);
            var items = await ProjectList(query)
                .OrderByDescending(m => m.RequestDate)
                .ThenByDescending(m => m.ReqId)
                .Skip(paging.Skip)
                .Take(paging.PageSize)
                .ToListAsync(ct);

            return PagedResult<MaintenanceRequestDto>.Create(items, totalCount, paging.PageNumber, paging.PageSize);
        }

        public async Task<MaintenanceRequestDetailDto> GetRequestDetailAsync(
            int reqId,
            int callerUserId,
            string callerRole,
            CancellationToken ct = default)
        {
            var detail = await LoadDetailOrThrowAsync(reqId, ct);

            var isAdmin = callerRole.Equals("Admin", StringComparison.OrdinalIgnoreCase);
            var isTenantOwner = callerRole.Equals("Tenant", StringComparison.OrdinalIgnoreCase) && detail.TenantId == callerUserId;
            var isLandlordOwner = callerRole.Equals("Landlord", StringComparison.OrdinalIgnoreCase) && detail.LandlordId == callerUserId;

            if (!isAdmin && !isTenantOwner && !isLandlordOwner)
            {
                throw new ForbiddenException("Access denied. You do not have permission to view this maintenance request.");
            }

            return detail;
        }

        public async Task<List<LinkableServiceOrderOptionDto>> GetLinkableServiceOrdersAsync(
            int landlordId,
            int? reqId,
            CancellationToken ct = default)
        {
            var isLandlord = await _context.Landlords
                .AsNoTracking()
                .AnyAsync(l => l.UserId == landlordId, ct);

            if (!isLandlord)
            {
                throw new ForbiddenException("Access denied. Only landlords can view landlord service orders.");
            }

            if (reqId.HasValue)
            {
                var reqMeta = await _context.MaintenanceRequests
                    .AsNoTracking()
                    .Where(m => m.ReqId == reqId.Value)
                    .Select(m => new
                    {
                        m.ReqId,
                        OwnerLandlordId = m.Lease != null ? (int?)m.Lease.Application.Property.LandlordId : null
                    })
                    .FirstOrDefaultAsync(ct);

                if (reqMeta == null)
                {
                    throw new NotFoundException("Maintenance request not found.");
                }

                if (reqMeta.OwnerLandlordId != landlordId)
                {
                    throw new ForbiddenException("Access denied. You can only inspect linkable orders for your own maintenance requests.");
                }
            }

            var rawOrders = await _context.ServiceOrders
                .AsNoTracking()
                .Where(o =>
                    o.LandlordId == landlordId
                    && o.Status != "Cancelled"
                    && (o.MaintenanceReqId == null || (reqId.HasValue && o.MaintenanceReqId == reqId.Value)))
                .OrderByDescending(o => o.OrderDate)
                .ThenByDescending(o => o.OrderId)
                .Take(100)
                .Select(o => new
                {
                    o.OrderId,
                    o.OrderDate,
                    o.Status,
                    o.MaintenanceReqId,
                    TotalAmount = o.OrderItems.Sum(oi => (decimal?)(oi.Quantity * oi.Price)) ?? 0m,
                    Packages = o.OrderItems.Select(oi => oi.Package.Title + " x" + oi.Quantity).ToList()
                })
                .ToListAsync(ct);

            var options = new List<LinkableServiceOrderOptionDto>();
            foreach (var o in rawOrders)
            {
                var packageSummary = "Service order";
                if (o.Packages.Count > 0)
                {
                    packageSummary = string.Join(", ", o.Packages);
                }

                options.Add(new LinkableServiceOrderOptionDto
                {
                    OrderId = o.OrderId,
                    OrderDate = o.OrderDate,
                    Status = o.Status,
                    TotalAmount = o.TotalAmount,
                    MaintenanceReqId = o.MaintenanceReqId,
                    PackageSummary = packageSummary
                });
            }

            return options;
        }

        public async Task<MaintenanceRequestDetailDto> StartWorkAsync(
            int landlordId,
            int reqId,
            StartMaintenanceDto dto,
            CancellationToken ct = default)
        {
            var req = await LoadOwnedByLandlordForUpdateAsync(landlordId, reqId, ct);

            if (req.Status != "Open")
            {
                throw new BadRequestException($"Only 'Open' maintenance requests can be started (Current status: {req.Status}).");
            }

            req.Status = "In Progress";
            if (dto.EstimatedCost.HasValue)
            {
                req.EstimatedCost = dto.EstimatedCost.Value;
            }

            if (!string.IsNullOrWhiteSpace(dto.ResolutionMethod))
            {
                req.ResolutionMethod = dto.ResolutionMethod.Trim();
            }

            await _context.SaveChangesAsync(ct);

            _logger.LogInformation(
                "Landlord {LandlordId} started maintenance request {ReqId} (EstimatedCost: {EstimatedCost})",
                landlordId,
                reqId,
                req.EstimatedCost);

            return await LoadDetailOrThrowAsync(req.ReqId, ct);
        }

        public async Task<MaintenanceRequestDetailDto> UpdateByLandlordAsync(
            int landlordId,
            int reqId,
            UpdateMaintenanceDto dto,
            CancellationToken ct = default)
        {
            var req = await LoadOwnedByLandlordForUpdateAsync(landlordId, reqId, ct);

            if (req.Status == "Closed")
            {
                throw new BadRequestException("Closed maintenance requests cannot be modified.");
            }

            if (!string.IsNullOrWhiteSpace(dto.Status))
            {
                if (!ValidStatuses.TryGetValue(dto.Status.Trim(), out var normalized))
                {
                    throw new BadRequestException("Invalid maintenance status.");
                }

                if (normalized == "Closed")
                {
                    throw new BadRequestException("Only the tenant can confirm and close a resolved maintenance request.");
                }

                if (normalized == "Resolved")
                {
                    throw new BadRequestException("Use the Resolve / Record Cost workflow so repair costs are logged to Expenses.");
                }

                if (req.Status == "Open" && normalized == "In Progress")
                {
                    req.Status = "In Progress";
                }
                else if (req.Status != normalized)
                {
                    throw new BadRequestException($"Cannot transition status from '{req.Status}' to '{normalized}'.");
                }
            }

            if (dto.EstimatedCost.HasValue)
            {
                req.EstimatedCost = dto.EstimatedCost.Value;
            }

            if (dto.ResolutionMethod != null)
            {
                if (string.IsNullOrWhiteSpace(dto.ResolutionMethod))
                {
                    req.ResolutionMethod = null;
                }
                else
                {
                    req.ResolutionMethod = dto.ResolutionMethod.Trim();
                }
            }

            await _context.SaveChangesAsync(ct);
            return await LoadDetailOrThrowAsync(req.ReqId, ct);
        }

        public async Task<MaintenanceResolveResponseDto> ResolveInternalAsync(
            int landlordId,
            int reqId,
            ResolveMaintenanceInternalDto dto,
            CancellationToken ct = default)
        {
            var req = await LoadOwnedByLandlordForUpdateAsync(landlordId, reqId, ct);
            if (req.Status == "Closed")
            {
                throw new BadRequestException("This maintenance request is already closed.");
            }

            var order = await _context.ServiceOrders
                .AsNoTracking()
                .Where(o => o.OrderId == dto.ServiceOrderId)
                .Select(o => new
                {
                    o.OrderId,
                    o.LandlordId,
                    o.Status,
                    o.MaintenanceReqId,
                    TotalAmount = o.OrderItems.Sum(oi => (decimal?)(oi.Quantity * oi.Price)) ?? 0m,
                    Packages = o.OrderItems.Select(oi => oi.Package.Title + " x" + oi.Quantity).ToList()
                })
                .FirstOrDefaultAsync(ct);

            if (order == null)
            {
                throw new NotFoundException("Service order not found.");
            }

            if (order.LandlordId != landlordId)
            {
                throw new ForbiddenException("Access denied. You can only link your own service orders.");
            }

            if (order.Status == "Cancelled")
            {
                throw new BadRequestException("Cannot resolve maintenance using a cancelled service order.");
            }

            if (order.MaintenanceReqId.HasValue && order.MaintenanceReqId.Value != reqId)
            {
                throw new ConflictException("Selected service order is already linked to another maintenance request.");
            }

            if (order.TotalAmount <= 0m)
            {
                throw new BadRequestException("Selected service order has no priced line items.");
            }

            string defaultDesc;
            if (order.Packages.Count > 0)
            {
                defaultDesc = $"Internal service order ({string.Join(", ", order.Packages)}): {req.Description}";
            }
            else
            {
                defaultDesc = $"Internal service order for: {req.Description}";
            }

            var finalDesc = defaultDesc;
            if (!string.IsNullOrWhiteSpace(dto.Description))
            {
                finalDesc = dto.Description.Trim();
            }

            if (finalDesc.Length > 500)
            {
                finalDesc = finalDesc.Substring(0, 500);
            }

            var method = "Internal Service Order";
            if (!string.IsNullOrWhiteSpace(dto.ResolutionMethod))
            {
                method = dto.ResolutionMethod.Trim();
            }

            var expenseId = await ExecuteRecordCostSpAsync(
                reqId,
                order.TotalAmount,
                finalDesc,
                order.OrderId,
                method,
                dto.MarkResolved,
                ct);

            _logger.LogInformation(
                "Landlord {LandlordId} resolved maintenance {ReqId} internally via order {OrderId} -> expense {ExpenseId} ({Amount} EGP)",
                landlordId,
                reqId,
                order.OrderId,
                expenseId,
                order.TotalAmount);

            var updated = await LoadDetailOrThrowAsync(reqId, ct);
            return new MaintenanceResolveResponseDto
            {
                Message = "Maintenance request linked to service order and recorded in Landlord Expenses.",
                ExpenseId = expenseId,
                RecordedAmount = order.TotalAmount,
                Request = updated
            };
        }

        public async Task<MaintenanceResolveResponseDto> ResolveExternalAsync(
            int landlordId,
            int reqId,
            ResolveMaintenanceExternalDto dto,
            CancellationToken ct = default)
        {
            var req = await LoadOwnedByLandlordForUpdateAsync(landlordId, reqId, ct);
            if (req.Status == "Closed")
            {
                throw new BadRequestException("This maintenance request is already closed.");
            }

            if (dto.Amount <= 0m || dto.Amount > 1_000_000m)
            {
                throw new BadRequestException("Repair cost must be between 0.01 and 1,000,000 EGP.");
            }

            var finalDesc = dto.Description.Trim();
            if (finalDesc.Length > 500)
            {
                finalDesc = finalDesc.Substring(0, 500);
            }

            var method = "External Contractor";
            if (!string.IsNullOrWhiteSpace(dto.ResolutionMethod))
            {
                method = dto.ResolutionMethod.Trim();
            }

            var expenseId = await ExecuteRecordCostSpAsync(
                reqId,
                dto.Amount,
                finalDesc,
                orderId: null,
                method,
                dto.MarkResolved,
                ct);

            _logger.LogInformation(
                "Landlord {LandlordId} recorded external repair cost for maintenance {ReqId} -> expense {ExpenseId} ({Amount} EGP)",
                landlordId,
                reqId,
                expenseId,
                dto.Amount);

            var updated = await LoadDetailOrThrowAsync(reqId, ct);
            return new MaintenanceResolveResponseDto
            {
                Message = "External repair cost recorded in Landlord Expenses.",
                ExpenseId = expenseId,
                RecordedAmount = dto.Amount,
                Request = updated
            };
        }

        public async Task<MaintenanceRequestDetailDto> CloseRequestAsync(int tenantId, int reqId, CancellationToken ct = default)
        {
            var req = await _context.MaintenanceRequests
                .FirstOrDefaultAsync(m => m.ReqId == reqId, ct);

            if (req == null)
            {
                throw new NotFoundException("Maintenance request not found.");
            }

            if (req.TenantId != tenantId)
            {
                throw new ForbiddenException("Access denied. You can only close your own maintenance requests.");
            }

            if (req.Status != "Resolved")
            {
                throw new BadRequestException($"Only 'Resolved' maintenance requests can be confirmed and closed (Current status: {req.Status}).");
            }

            req.Status = "Closed";
            await _context.SaveChangesAsync(ct);

            _logger.LogInformation("Tenant {TenantId} closed maintenance request {ReqId}", tenantId, reqId);
            return await LoadDetailOrThrowAsync(req.ReqId, ct);
        }

        private async Task<MaintenanceRequest> LoadOwnedByLandlordForUpdateAsync(int landlordId, int reqId, CancellationToken ct)
        {
            var req = await _context.MaintenanceRequests
                .Include(m => m.Lease)
                    .ThenInclude(l => l!.Application)
                        .ThenInclude(a => a.Property)
                .FirstOrDefaultAsync(m => m.ReqId == reqId, ct);

            if (req == null)
            {
                throw new NotFoundException("Maintenance request not found.");
            }

            var ownerLandlordId = req.Lease?.Application.Property.LandlordId;
            if (!ownerLandlordId.HasValue || ownerLandlordId.Value != landlordId)
            {
                throw new ForbiddenException("Access denied. You can only manage maintenance requests on your own properties.");
            }

            return req;
        }

        private async Task<int> ExecuteRecordCostSpAsync(
            int reqId,
            decimal amount,
            string description,
            int? orderId,
            string resolutionMethod,
            bool markResolved,
            CancellationToken ct)
        {
            var amountParam = new SqlParameter("@Amount", SqlDbType.Decimal)
            {
                Precision = 12,
                Scale = 2,
                Value = amount
            };

            var expenseIdParam = new SqlParameter("@Expense_ID", SqlDbType.Int)
            {
                Direction = ParameterDirection.Output
            };

            await _context.Database.ExecuteSqlRawAsync(
                "EXEC [dbo].[sp_Maintenance_RecordCost] @Req_ID, @Amount, @Description, @Order_ID, @Resolution_Method, @Mark_Resolved, @Expense_ID OUTPUT",
                new object[]
                {
                    new SqlParameter("@Req_ID", SqlDbType.Int) { Value = reqId },
                    amountParam,
                    new SqlParameter("@Description", SqlDbType.NVarChar, 500) { Value = description },
                    new SqlParameter("@Order_ID", SqlDbType.Int) { Value = (object?)orderId ?? DBNull.Value },
                    new SqlParameter("@Resolution_Method", SqlDbType.NVarChar, 200) { Value = resolutionMethod },
                    new SqlParameter("@Mark_Resolved", SqlDbType.Bit) { Value = markResolved },
                    expenseIdParam
                },
                ct);

            _context.ChangeTracker.Clear();

            if (expenseIdParam.Value is int id)
            {
                return id;
            }

            return Convert.ToInt32(expenseIdParam.Value);
        }

        private static IQueryable<MaintenanceRequest> ApplyStatusAndSearchFilters(
            IQueryable<MaintenanceRequest> query,
            string? status,
            string? search)
        {
            if (!string.IsNullOrWhiteSpace(status))
            {
                if (!ValidStatuses.TryGetValue(status.Trim(), out var normalized))
                {
                    throw new BadRequestException("Invalid maintenance status filter. Allowed: Open, In Progress, Resolved, Closed.");
                }

                query = query.Where(m => m.Status == normalized);
            }

            foreach (var rawToken in SearchQueryHelper.Tokenize(search))
            {
                var token = rawToken;
                query = query.Where(m =>
                    m.Description.ToLower().Contains(token)
                    || (m.ResolutionMethod != null && m.ResolutionMethod.ToLower().Contains(token))
                    || (m.Tenant.User.Fname + " " + m.Tenant.User.Lname).ToLower().Contains(token)
                    || (m.Lease != null && (
                        m.Lease.Application.Property.Address.ToLower().Contains(token)
                        || m.Lease.Application.Property.District.ToLower().Contains(token)
                        || (m.Lease.Application.Property.Landlord.User.Fname + " " + m.Lease.Application.Property.Landlord.User.Lname).ToLower().Contains(token))));
            }

            return query;
        }

        private static IQueryable<MaintenanceRequestDto> ProjectList(IQueryable<MaintenanceRequest> query)
        {
            return query.Select(m => new MaintenanceRequestDto
            {
                ReqId = m.ReqId,
                LeaseId = m.LeaseId,
                PropertyId = m.Lease != null ? (int?)m.Lease.Application.PropertyId : null,
                PropertyAddress = m.Lease != null ? m.Lease.Application.Property.Address : "Unassigned Property",
                District = m.Lease != null ? m.Lease.Application.Property.District : "—",
                TenantId = m.TenantId,
                TenantName = m.Tenant.User.Fname + " " + m.Tenant.User.Lname,
                LandlordId = m.Lease != null ? (int?)m.Lease.Application.Property.LandlordId : null,
                LandlordName = m.Lease != null
                    ? m.Lease.Application.Property.Landlord.User.Fname + " " + m.Lease.Application.Property.Landlord.User.Lname
                    : "—",
                RequestDate = m.RequestDate,
                Description = m.Description,
                Status = m.Status,
                ResolutionMethod = m.ResolutionMethod,
                EstimatedCost = m.EstimatedCost,
                ActualCost = m.ActualCost,
                ResolvedDate = m.ResolvedDate,
                RecordedExpense = m.Expense != null
                    ? m.Expense.Amount
                    : (m.ServiceOrder != null && m.ServiceOrder.Expense != null ? m.ServiceOrder.Expense.Amount : 0m),
                ExpenseId = m.Expense != null
                    ? (int?)m.Expense.ExpenseId
                    : (m.ServiceOrder != null && m.ServiceOrder.Expense != null ? (int?)m.ServiceOrder.Expense.ExpenseId : null),
                ServiceOrderId = m.ServiceOrder != null ? (int?)m.ServiceOrder.OrderId : null,
                FromDamageReportId = m.ReportId,
                FromDamageItemNo = m.ItemNo
            });
        }

        private async Task<MaintenanceRequestDetailDto> LoadDetailOrThrowAsync(int reqId, CancellationToken ct)
        {
            var detail = await _context.MaintenanceRequests
                .AsNoTracking()
                .Where(m => m.ReqId == reqId)
                .Select(m => new MaintenanceRequestDetailDto
                {
                    ReqId = m.ReqId,
                    LeaseId = m.LeaseId,
                    PropertyId = m.Lease != null ? (int?)m.Lease.Application.PropertyId : null,
                    PropertyAddress = m.Lease != null ? m.Lease.Application.Property.Address : "Unassigned Property",
                    District = m.Lease != null ? m.Lease.Application.Property.District : "—",
                    TenantId = m.TenantId,
                    TenantName = m.Tenant.User.Fname + " " + m.Tenant.User.Lname,
                    LandlordId = m.Lease != null ? (int?)m.Lease.Application.Property.LandlordId : null,
                    LandlordName = m.Lease != null
                        ? m.Lease.Application.Property.Landlord.User.Fname + " " + m.Lease.Application.Property.Landlord.User.Lname
                        : "—",
                    RequestDate = m.RequestDate,
                    Description = m.Description,
                    Status = m.Status,
                    ResolutionMethod = m.ResolutionMethod,
                    EstimatedCost = m.EstimatedCost,
                    ActualCost = m.ActualCost,
                    ResolvedDate = m.ResolvedDate,
                    RecordedExpense = m.Expense != null
                        ? m.Expense.Amount
                        : (m.ServiceOrder != null && m.ServiceOrder.Expense != null ? m.ServiceOrder.Expense.Amount : 0m),
                    ExpenseId = m.Expense != null
                        ? (int?)m.Expense.ExpenseId
                        : (m.ServiceOrder != null && m.ServiceOrder.Expense != null ? (int?)m.ServiceOrder.Expense.ExpenseId : null),
                    ExpenseDate = m.Expense != null
                        ? (DateOnly?)m.Expense.ExpenseDate
                        : (m.ServiceOrder != null && m.ServiceOrder.Expense != null ? (DateOnly?)m.ServiceOrder.Expense.ExpenseDate : null),
                    ExpenseCategory = m.Expense != null
                        ? m.Expense.Category
                        : (m.ServiceOrder != null && m.ServiceOrder.Expense != null ? m.ServiceOrder.Expense.Category : null),
                    ExpenseDescription = m.Expense != null
                        ? m.Expense.Description
                        : (m.ServiceOrder != null && m.ServiceOrder.Expense != null ? m.ServiceOrder.Expense.Description : null),
                    ServiceOrderId = m.ServiceOrder != null ? (int?)m.ServiceOrder.OrderId : null,
                    ServiceOrderStatus = m.ServiceOrder != null ? m.ServiceOrder.Status : null,
                    ServiceOrderDate = m.ServiceOrder != null ? (DateOnly?)m.ServiceOrder.OrderDate : null,
                    ServiceOrderTotal = m.ServiceOrder != null
                        ? (decimal?)(m.ServiceOrder.OrderItems.Sum(oi => (decimal?)(oi.Quantity * oi.Price)) ?? 0m)
                        : null,
                    ServiceOrderPackages = m.ServiceOrder != null
                        ? m.ServiceOrder.OrderItems.Select(oi => oi.Package.Title + " x" + oi.Quantity + " (" + oi.Price + " EGP)").ToList()
                        : new List<string>(),
                    FromDamageReportId = m.ReportId,
                    FromDamageItemNo = m.ItemNo,
                    DamageDescription = m.DamageRecord != null ? m.DamageRecord.Description : null,
                    DamageCost = m.DamageRecord != null ? m.DamageRecord.Cost : null
                })
                .FirstOrDefaultAsync(ct);

            if (detail == null)
            {
                throw new NotFoundException("Maintenance request not found.");
            }

            return detail;
        }
    }
}

using System.Data;
using Microsoft.Data.SqlClient;
using Microsoft.EntityFrameworkCore;
using Rental_Property_website.Data;
using Rental_Property_website.DTOs.Common;
using Rental_Property_website.DTOs.Inspections;
using Rental_Property_website.Exceptions;
using Rental_Property_website.Models;
using Rental_Property_website.Services.Interfaces;

namespace Rental_Property_website.Services.Implementations
{
    public class InspectionService : IInspectionService
    {
        internal const string DepositRefundDescriptionPrefix = "Security Deposit Refund (Move-Out Inspection): ";

        private static readonly string[] EligibleLeaseStatuses = new string[]
        {
            "Expired",
            "Terminated"
        };

        internal static string BuildDepositRefundPrefix(string propertyAddress)
        {
            var truncatedAddress = propertyAddress.Length > 200
                ? propertyAddress.Substring(0, 200)
                : propertyAddress;

            return $"{DepositRefundDescriptionPrefix}{truncatedAddress} — Deposit ";
        }

        internal static Task<bool> HasDepositRefundExpenseAsync(
            AppDbContext context,
            int landlordId,
            string propertyAddress,
            DateOnly inspectionDate,
            CancellationToken ct)
        {
            var prefix = BuildDepositRefundPrefix(propertyAddress);
            return context.Expenses
                .AsNoTracking()
                .AnyAsync(e =>
                    e.LandlordId == landlordId
                    && e.Category == "Other"
                    && e.OrderId == null
                    && e.MaintenanceReqId == null
                    && e.PenaltyId == null
                    && e.ExpenseDate >= inspectionDate
                    && e.Description != null
                    && e.Description.StartsWith(prefix), ct);
        }

        private readonly AppDbContext _context;
        private readonly ILogger<InspectionService> _logger;

        public InspectionService(AppDbContext context, ILogger<InspectionService> logger)
        {
            _context = context;
            _logger = logger;
        }

        public async Task<List<EligibleInspectionLeaseDto>> GetLandlordEligibleLeasesAsync(
            int landlordId,
            CancellationToken ct = default)
        {
            var isLandlord = await _context.Landlords
                .AsNoTracking()
                .AnyAsync(l => l.UserId == landlordId, ct);

            if (!isLandlord)
            {
                throw new ForbiddenException("Access denied. Only landlords can manage move-out inspections.");
            }

            await LeaseLifecycleHelper.SyncExpiredLeasesAsync(_context, ct);

            return await _context.LeaseContracts
                .AsNoTracking()
                .Where(l =>
                    l.Application.Property.LandlordId == landlordId
                    && l.InspectionReport == null
                    && EligibleLeaseStatuses.Contains(l.Status))
                .OrderByDescending(l => l.EndDate)
                .ThenByDescending(l => l.LeaseId)
                .Take(100)
                .Select(l => new EligibleInspectionLeaseDto
                {
                    LeaseId = l.LeaseId,
                    PropertyId = l.Application.PropertyId,
                    PropertyAddress = l.Application.Property.Address,
                    District = l.Application.Property.District,
                    TenantId = l.Application.TenantId,
                    TenantName = l.Application.Tenant.User.Fname + " " + l.Application.Tenant.User.Lname,
                    StartDate = l.StartDate,
                    EndDate = l.EndDate,
                    SecurityDeposit = l.SecurityDeposit ?? 0m,
                    Status = l.Status
                })
                .ToListAsync(ct);
        }

        public async Task<PagedResult<InspectionReportListItemDto>> GetLandlordInspectionsAsync(
            int landlordId,
            bool? finalized,
            string? search,
            PaginationParams paging,
            CancellationToken ct = default)
        {
            var isLandlord = await _context.Landlords
                .AsNoTracking()
                .AnyAsync(l => l.UserId == landlordId, ct);

            if (!isLandlord)
            {
                throw new ForbiddenException("Access denied. Only landlords can view landlord inspection reports.");
            }

            await LeaseLifecycleHelper.SyncExpiredLeasesAsync(_context, ct);

            var query = _context.InspectionReports
                .AsNoTracking()
                .Where(r => r.Lease.Application.Property.LandlordId == landlordId);

            foreach (var rawToken in SearchQueryHelper.Tokenize(search))
            {
                var token = rawToken;
                query = query.Where(r =>
                    r.Lease.Application.Property.Address.ToLower().Contains(token)
                    || r.Lease.Application.Property.District.ToLower().Contains(token)
                    || (r.Lease.Application.Tenant.User.Fname + " " + r.Lease.Application.Tenant.User.Lname).ToLower().Contains(token)
                    || (r.Description != null && r.Description.ToLower().Contains(token)));
            }

            var refundExpenses = await _context.Expenses
                .AsNoTracking()
                .Where(e =>
                    e.LandlordId == landlordId
                    && e.Category == "Other"
                    && e.OrderId == null
                    && e.MaintenanceReqId == null
                    && e.PenaltyId == null
                    && e.Description != null
                    && e.Description.StartsWith(DepositRefundDescriptionPrefix))
                .Select(e => new
                {
                    e.ExpenseDate,
                    e.Description
                })
                .ToListAsync(ct);

            var refundFinalizedIds = new HashSet<int>();
            if (refundExpenses.Count > 0)
            {
                var uninvoicedCandidates = await query
                    .Where(r => r.InvoiceId == null)
                    .Select(r => new
                    {
                        r.ReportId,
                        r.InspectionDate,
                        PropertyAddress = r.Lease.Application.Property.Address
                    })
                    .ToListAsync(ct);

                foreach (var candidate in uninvoicedCandidates)
                {
                    var prefix = BuildDepositRefundPrefix(candidate.PropertyAddress);
                    if (refundExpenses.Any(e =>
                        e.ExpenseDate >= candidate.InspectionDate
                        && e.Description != null
                        && e.Description.StartsWith(prefix, StringComparison.Ordinal)))
                    {
                        refundFinalizedIds.Add(candidate.ReportId);
                    }
                }
            }

            if (finalized.HasValue)
            {
                if (finalized.Value)
                {
                    query = query.Where(r => r.InvoiceId != null || refundFinalizedIds.Contains(r.ReportId));
                }
                else
                {
                    query = query.Where(r => r.InvoiceId == null && !refundFinalizedIds.Contains(r.ReportId));
                }
            }

            var totalCount = await query.CountAsync(ct);
            var items = await ProjectReports(query)
                .OrderByDescending(r => r.InspectionDate)
                .ThenByDescending(r => r.ReportId)
                .Skip(paging.Skip)
                .Take(paging.PageSize)
                .ToListAsync(ct);

            if (refundFinalizedIds.Count > 0)
            {
                foreach (var item in items)
                {
                    if (!item.IsFinalized && refundFinalizedIds.Contains(item.ReportId))
                    {
                        item.IsFinalized = true;
                    }
                }
            }

            return PagedResult<InspectionReportListItemDto>.Create(items, totalCount, paging.PageNumber, paging.PageSize);
        }

        public async Task<PagedResult<InspectionReportListItemDto>> GetTenantInspectionsAsync(
            int tenantId,
            PaginationParams paging,
            CancellationToken ct = default)
        {
            var isTenant = await _context.Tenants
                .AsNoTracking()
                .AnyAsync(t => t.UserId == tenantId, ct);

            if (!isTenant)
            {
                throw new ForbiddenException("Access denied. Only tenants can view tenant inspection settlements.");
            }

            await LeaseLifecycleHelper.SyncExpiredLeasesAsync(_context, ct);

            var query = _context.InspectionReports
                .AsNoTracking()
                .Where(r => r.Lease.Application.TenantId == tenantId);

            var totalCount = await query.CountAsync(ct);
            var items = await ProjectReports(query)
                .OrderByDescending(r => r.InspectionDate)
                .ThenByDescending(r => r.ReportId)
                .Skip(paging.Skip)
                .Take(paging.PageSize)
                .ToListAsync(ct);

            var uninvoicedItems = items.Where(i => !i.IsFinalized).ToList();
            if (uninvoicedItems.Count > 0)
            {
                var landlordIds = uninvoicedItems.Select(i => i.LandlordId).Distinct().ToList();
                var refundExpenses = await _context.Expenses
                    .AsNoTracking()
                    .Where(e =>
                        landlordIds.Contains(e.LandlordId)
                        && e.Category == "Other"
                        && e.OrderId == null
                        && e.MaintenanceReqId == null
                        && e.PenaltyId == null
                        && e.Description != null
                        && e.Description.StartsWith(DepositRefundDescriptionPrefix))
                    .Select(e => new
                    {
                        e.LandlordId,
                        e.ExpenseDate,
                        e.Description
                    })
                    .ToListAsync(ct);

                if (refundExpenses.Count > 0)
                {
                    foreach (var item in uninvoicedItems)
                    {
                        var prefix = BuildDepositRefundPrefix(item.PropertyAddress);
                        if (refundExpenses.Any(e =>
                            e.LandlordId == item.LandlordId
                            && e.ExpenseDate >= item.InspectionDate
                            && e.Description != null
                            && e.Description.StartsWith(prefix, StringComparison.Ordinal)))
                        {
                            item.IsFinalized = true;
                        }
                    }
                }
            }

            return PagedResult<InspectionReportListItemDto>.Create(items, totalCount, paging.PageNumber, paging.PageSize);
        }

        public async Task<InspectionReportDetailDto> GetByReportIdAsync(
            int reportId,
            int callerUserId,
            string callerRole,
            CancellationToken ct = default)
        {
            await LeaseLifecycleHelper.SyncExpiredLeasesAsync(_context, ct);
            var detail = await LoadDetailOrThrowAsync(r => r.ReportId == reportId, ct);
            EnforceReadAccess(detail, callerUserId, callerRole);
            return detail;
        }

        public async Task<InspectionReportDetailDto> GetByLeaseIdAsync(
            int leaseId,
            int callerUserId,
            string callerRole,
            CancellationToken ct = default)
        {
            await LeaseLifecycleHelper.SyncExpiredLeasesAsync(_context, ct);
            var detail = await LoadDetailOrThrowAsync(r => r.LeaseId == leaseId, ct);
            EnforceReadAccess(detail, callerUserId, callerRole);
            return detail;
        }

        public async Task<InspectionReportDetailDto> CreateReportAsync(
            int landlordId,
            CreateInspectionReportDto dto,
            CancellationToken ct = default)
        {
            var isLandlord = await _context.Landlords
                .AsNoTracking()
                .AnyAsync(l => l.UserId == landlordId, ct);

            if (!isLandlord)
            {
                throw new ForbiddenException("Access denied. Only landlords can create inspection reports.");
            }

            await LeaseLifecycleHelper.SyncExpiredLeasesAsync(_context, ct);

            var lease = await _context.LeaseContracts
                .AsNoTracking()
                .Where(l => l.LeaseId == dto.LeaseId)
                .Select(l => new
                {
                    l.LeaseId,
                    l.Status,
                    OwnerLandlordId = l.Application.Property.LandlordId,
                    HasReport = l.InspectionReport != null
                })
                .FirstOrDefaultAsync(ct);

            if (lease == null)
            {
                throw new NotFoundException("Lease contract not found.");
            }

            if (lease.OwnerLandlordId != landlordId)
            {
                throw new ForbiddenException("Access denied. You can only create inspection reports for your own properties.");
            }

            if (!EligibleLeaseStatuses.Contains(lease.Status, StringComparer.OrdinalIgnoreCase))
            {
                throw new BadRequestException(
                    "Move-out inspection reports can only be created for Expired or Terminated leases.");
            }

            if (lease.HasReport)
            {
                throw new ConflictException("A move-out inspection report already exists for this lease.");
            }

            var today = AppClock.LocalToday;
            var inspectionDate = dto.InspectionDate ?? today;
            if (inspectionDate < new DateOnly(2000, 1, 1) || inspectionDate > today.AddDays(7))
            {
                throw new BadRequestException($"Inspection date must be between 2000-01-01 and {today.AddDays(7):yyyy-MM-dd}.");
            }

            string? description = null;
            if (!string.IsNullOrWhiteSpace(dto.Description))
            {
                description = dto.Description.Trim();
            }

            if (description != null && description.Length > 500)
            {
                throw new BadRequestException("Inspection description cannot exceed 500 characters.");
            }

            var report = new InspectionReport
            {
                LeaseId = lease.LeaseId,
                InvoiceId = null,
                InspectionDate = inspectionDate,
                Description = description
            };

            _context.InspectionReports.Add(report);
            await _context.SaveChangesAsync(ct);

            _logger.LogInformation(
                "Landlord {LandlordId} created inspection report {ReportId} for lease {LeaseId}",
                landlordId,
                report.ReportId,
                lease.LeaseId);

            return await LoadDetailOrThrowAsync(r => r.ReportId == report.ReportId, ct);
        }

        public async Task<DamageRecordDto> AddDamageAsync(
            int landlordId,
            int reportId,
            DamageRecordInputDto dto,
            CancellationToken ct = default)
        {
            await using var tx = await _context.Database.BeginTransactionAsync(ct);

            await _context.Database.ExecuteSqlRawAsync(
                "SELECT [Report_ID] FROM [dbo].[Inspection_Report] WITH (UPDLOCK, HOLDLOCK) WHERE [Report_ID] = @ReportId",
                new object[] { new SqlParameter("@ReportId", SqlDbType.Int) { Value = reportId } },
                ct);

            var report = await LoadOwnedEditableReportAsync(landlordId, reportId, ct);

            var desc = dto.Description.Trim();
            if (desc.Length < 3 || desc.Length > 300)
            {
                throw new BadRequestException("Damage description must be between 3 and 300 characters.");
            }

            if (dto.Cost <= 0m || dto.Cost > 1_000_000m)
            {
                throw new BadRequestException("Damage cost must be between 0.01 and 1,000,000 EGP.");
            }

            var maxItemNo = await _context.DamageRecords
                .Where(d => d.ReportId == report.ReportId)
                .MaxAsync(d => (int?)d.ItemNo, ct);

            var nextItemNo = (maxItemNo ?? 0) + 1;

            var record = new DamageRecord
            {
                ReportId = report.ReportId,
                ItemNo = nextItemNo,
                Description = desc,
                Cost = dto.Cost
            };

            _context.DamageRecords.Add(record);
            await _context.SaveChangesAsync(ct);
            await tx.CommitAsync(ct);

            return new DamageRecordDto
            {
                ReportId = record.ReportId,
                ItemNo = record.ItemNo,
                Description = record.Description,
                Cost = record.Cost ?? 0m
            };
        }

        public async Task<DamageRecordDto> UpdateDamageAsync(
            int landlordId,
            int reportId,
            int itemNo,
            DamageRecordInputDto dto,
            CancellationToken ct = default)
        {
            var report = await LoadOwnedEditableReportAsync(landlordId, reportId, ct);

            var record = await _context.DamageRecords
                .Include(d => d.MaintenanceRequest)
                .FirstOrDefaultAsync(d => d.ReportId == report.ReportId && d.ItemNo == itemNo, ct);

            if (record == null)
            {
                throw new NotFoundException("Damage record not found.");
            }

            var desc = dto.Description.Trim();
            if (desc.Length < 3 || desc.Length > 300)
            {
                throw new BadRequestException("Damage description must be between 3 and 300 characters.");
            }

            if (dto.Cost <= 0m || dto.Cost > 1_000_000m)
            {
                throw new BadRequestException("Damage cost must be between 0.01 and 1,000,000 EGP.");
            }

            record.Description = desc;
            record.Cost = dto.Cost;
            await _context.SaveChangesAsync(ct);

            return new DamageRecordDto
            {
                ReportId = record.ReportId,
                ItemNo = record.ItemNo,
                Description = record.Description,
                Cost = record.Cost ?? 0m,
                MaintenanceReqId = record.MaintenanceRequest?.ReqId,
                MaintenanceStatus = record.MaintenanceRequest?.Status
            };
        }

        public async Task DeleteDamageAsync(
            int landlordId,
            int reportId,
            int itemNo,
            CancellationToken ct = default)
        {
            var report = await LoadOwnedEditableReportAsync(landlordId, reportId, ct);

            var record = await _context.DamageRecords
                .Include(d => d.MaintenanceRequest)
                .FirstOrDefaultAsync(d => d.ReportId == report.ReportId && d.ItemNo == itemNo, ct);

            if (record == null)
            {
                throw new NotFoundException("Damage record not found.");
            }

            if (record.MaintenanceRequest != null)
            {
                throw new ConflictException("Cannot delete a damage item that has already been converted into a maintenance request.");
            }

            _context.DamageRecords.Remove(record);
            await _context.SaveChangesAsync(ct);
        }

        public async Task<DamageRecordDto> ConvertDamageToMaintenanceAsync(
            int landlordId,
            int reportId,
            int itemNo,
            CancellationToken ct = default)
        {
            await using var tx = await _context.Database.BeginTransactionAsync(ct);

            await _context.Database.ExecuteSqlRawAsync(
                "SELECT [Report_ID] FROM [dbo].[Inspection_Report] WITH (UPDLOCK, HOLDLOCK) WHERE [Report_ID] = @ReportId",
                new object[] { new SqlParameter("@ReportId", SqlDbType.Int) { Value = reportId } },
                ct);

            var report = await _context.InspectionReports
                .Include(r => r.Lease)
                    .ThenInclude(l => l.Application)
                        .ThenInclude(a => a.Property)
                .FirstOrDefaultAsync(r => r.ReportId == reportId, ct);

            if (report == null)
            {
                throw new NotFoundException("Inspection report not found.");
            }

            if (report.Lease.Application.Property.LandlordId != landlordId)
            {
                throw new ForbiddenException("Access denied. You can only manage inspections for your own properties.");
            }

            if (report.InvoiceId.HasValue
                || await HasDepositRefundExpenseAsync(
                    _context,
                    report.Lease.Application.Property.LandlordId,
                    report.Lease.Application.Property.Address,
                    report.InspectionDate,
                    ct))
            {
                throw new ConflictException("This inspection report has already been finalized and is locked.");
            }

            var damage = await _context.DamageRecords
                .Include(d => d.MaintenanceRequest)
                .FirstOrDefaultAsync(d => d.ReportId == reportId && d.ItemNo == itemNo, ct);

            if (damage == null)
            {
                throw new NotFoundException("Damage record not found.");
            }

            if (damage.MaintenanceRequest != null)
            {
                throw new ConflictException("This damage item has already been converted into a maintenance request.");
            }

            var maintDesc = $"Move-out damage repair: {damage.Description}";
            if (maintDesc.Length > 500)
            {
                maintDesc = maintDesc.Substring(0, 500);
            }

            var req = new MaintenanceRequest
            {
                LeaseId = report.LeaseId,
                ReportId = damage.ReportId,
                ItemNo = damage.ItemNo,
                RequestDate = AppClock.LocalToday,
                Description = maintDesc,
                EstimatedCost = damage.Cost,
                Status = "Open"
            };

            _context.MaintenanceRequests.Add(req);
            await _context.SaveChangesAsync(ct);
            await tx.CommitAsync(ct);

            _logger.LogInformation(
                "Landlord {LandlordId} converted damage ({ReportId}, #{ItemNo}) into maintenance request {ReqId}",
                landlordId,
                reportId,
                itemNo,
                req.ReqId);

            return new DamageRecordDto
            {
                ReportId = damage.ReportId,
                ItemNo = damage.ItemNo,
                Description = damage.Description,
                Cost = damage.Cost ?? 0m,
                MaintenanceReqId = req.ReqId,
                MaintenanceStatus = req.Status
            };
        }

        private async Task<InspectionReport> LoadOwnedEditableReportAsync(int landlordId, int reportId, CancellationToken ct)
        {
            var report = await _context.InspectionReports
                .Include(r => r.Lease)
                    .ThenInclude(l => l.Application)
                        .ThenInclude(a => a.Property)
                .FirstOrDefaultAsync(r => r.ReportId == reportId, ct);

            if (report == null)
            {
                throw new NotFoundException("Inspection report not found.");
            }

            if (report.Lease.Application.Property.LandlordId != landlordId)
            {
                throw new ForbiddenException("Access denied. You can only edit inspections for your own properties.");
            }

            if (report.InvoiceId.HasValue
                || await HasDepositRefundExpenseAsync(
                    _context,
                    report.Lease.Application.Property.LandlordId,
                    report.Lease.Application.Property.Address,
                    report.InspectionDate,
                    ct))
            {
                throw new ConflictException("This inspection report has already been finalized and is locked.");
            }

            return report;
        }

        private static void EnforceReadAccess(InspectionReportDetailDto detail, int callerUserId, string callerRole)
        {
            var isAdmin = callerRole.Equals("Admin", StringComparison.OrdinalIgnoreCase);
            var isTenant = callerRole.Equals("Tenant", StringComparison.OrdinalIgnoreCase) && detail.TenantId == callerUserId;
            var isLandlord = callerRole.Equals("Landlord", StringComparison.OrdinalIgnoreCase) && detail.LandlordId == callerUserId;

            if (!isAdmin && !isTenant && !isLandlord)
            {
                throw new ForbiddenException("Access denied. You do not have permission to view this inspection report.");
            }
        }

        private static IQueryable<InspectionReportListItemDto> ProjectReports(IQueryable<InspectionReport> query)
        {
            return query.Select(r => new InspectionReportListItemDto
            {
                ReportId = r.ReportId,
                LeaseId = r.LeaseId,
                PropertyId = r.Lease.Application.PropertyId,
                PropertyAddress = r.Lease.Application.Property.Address,
                District = r.Lease.Application.Property.District,
                TenantId = r.Lease.Application.TenantId,
                TenantName = r.Lease.Application.Tenant.User.Fname + " " + r.Lease.Application.Tenant.User.Lname,
                LandlordId = r.Lease.Application.Property.LandlordId,
                LandlordName = r.Lease.Application.Property.Landlord.User.Fname + " " + r.Lease.Application.Property.Landlord.User.Lname,
                InspectionDate = r.InspectionDate,
                Description = r.Description,
                SecurityDeposit = r.Lease.SecurityDeposit ?? 0m,
                DamageCount = r.DamageRecords.Count(),
                TotalDamages = r.DamageRecords.Sum(d => (decimal?)(d.Cost ?? 0m)) ?? 0m,
                DepositToReturnToTenant = (r.Lease.SecurityDeposit ?? 0m) > (r.DamageRecords.Sum(d => (decimal?)(d.Cost ?? 0m)) ?? 0m)
                    ? (r.Lease.SecurityDeposit ?? 0m) - (r.DamageRecords.Sum(d => (decimal?)(d.Cost ?? 0m)) ?? 0m)
                    : 0m,
                BalanceBilledToTenant = (r.DamageRecords.Sum(d => (decimal?)(d.Cost ?? 0m)) ?? 0m) > (r.Lease.SecurityDeposit ?? 0m)
                    ? (r.DamageRecords.Sum(d => (decimal?)(d.Cost ?? 0m)) ?? 0m) - (r.Lease.SecurityDeposit ?? 0m)
                    : 0m,
                SettlementInvoiceId = r.InvoiceId,
                SettlementInvoiceStatus = r.Invoice != null ? r.Invoice.Status : null,
                IsFinalized = r.InvoiceId != null
            });
        }

        private async Task<InspectionReportDetailDto> LoadDetailOrThrowAsync(
            System.Linq.Expressions.Expression<Func<InspectionReport, bool>> predicate,
            CancellationToken ct)
        {
            var detail = await _context.InspectionReports
                .AsNoTracking()
                .Where(predicate)
                .Select(r => new InspectionReportDetailDto
                {
                    ReportId = r.ReportId,
                    LeaseId = r.LeaseId,
                    PropertyId = r.Lease.Application.PropertyId,
                    PropertyAddress = r.Lease.Application.Property.Address,
                    District = r.Lease.Application.Property.District,
                    TenantId = r.Lease.Application.TenantId,
                    TenantName = r.Lease.Application.Tenant.User.Fname + " " + r.Lease.Application.Tenant.User.Lname,
                    LandlordId = r.Lease.Application.Property.LandlordId,
                    LandlordName = r.Lease.Application.Property.Landlord.User.Fname + " " + r.Lease.Application.Property.Landlord.User.Lname,
                    InspectionDate = r.InspectionDate,
                    Description = r.Description,
                    LeaseStatus = r.Lease.Status,
                    LeaseStartDate = r.Lease.StartDate,
                    LeaseEndDate = r.Lease.EndDate,
                    SecurityDeposit = r.Lease.SecurityDeposit ?? 0m,
                    DamageCount = r.DamageRecords.Count(),
                    TotalDamages = r.DamageRecords.Sum(d => (decimal?)(d.Cost ?? 0m)) ?? 0m,
                    DepositToReturnToTenant = (r.Lease.SecurityDeposit ?? 0m) > (r.DamageRecords.Sum(d => (decimal?)(d.Cost ?? 0m)) ?? 0m)
                        ? (r.Lease.SecurityDeposit ?? 0m) - (r.DamageRecords.Sum(d => (decimal?)(d.Cost ?? 0m)) ?? 0m)
                        : 0m,
                    BalanceBilledToTenant = (r.DamageRecords.Sum(d => (decimal?)(d.Cost ?? 0m)) ?? 0m) > (r.Lease.SecurityDeposit ?? 0m)
                        ? (r.DamageRecords.Sum(d => (decimal?)(d.Cost ?? 0m)) ?? 0m) - (r.Lease.SecurityDeposit ?? 0m)
                        : 0m,
                    SettlementInvoiceId = r.InvoiceId,
                    SettlementInvoiceStatus = r.Invoice != null ? r.Invoice.Status : null,
                    IsFinalized = r.InvoiceId != null,
                    Damages = r.DamageRecords
                        .OrderBy(d => d.ItemNo)
                        .Select(d => new DamageRecordDto
                        {
                            ReportId = d.ReportId,
                            ItemNo = d.ItemNo,
                            Description = d.Description,
                            Cost = d.Cost ?? 0m,
                            MaintenanceReqId = d.MaintenanceRequest != null ? (int?)d.MaintenanceRequest.ReqId : null,
                            MaintenanceStatus = d.MaintenanceRequest != null ? d.MaintenanceRequest.Status : null
                        })
                        .ToList()
                })
                .FirstOrDefaultAsync(ct);

            if (detail == null)
            {
                throw new NotFoundException("Inspection report not found.");
            }

            if (!detail.IsFinalized)
            {
                detail.IsFinalized = await HasDepositRefundExpenseAsync(
                    _context,
                    detail.LandlordId,
                    detail.PropertyAddress,
                    detail.InspectionDate,
                    ct);
            }

            return detail;
        }
    }
}

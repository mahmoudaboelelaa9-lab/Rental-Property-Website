using Microsoft.EntityFrameworkCore;
using Rental_Property_website.Data;
using Rental_Property_website.DTOs.Reports;
using Rental_Property_website.Exceptions;
using Rental_Property_website.Services.Interfaces;

namespace Rental_Property_website.Services.Implementations;

public class ManagerialReportService : IManagerialReportService
{
    private readonly AppDbContext _context;
    private readonly ILogger<ManagerialReportService> _logger;

    public ManagerialReportService(
        AppDbContext context,
        ILogger<ManagerialReportService> logger)
    {
        _context = context;
        _logger = logger;
    }

    private static decimal Pct(decimal part, decimal total) =>
        total > 0m ? decimal.Round((part / total) * 100m, 1) : 0m;

    private static List<LabelCountDto> ToShareList(IEnumerable<(string Label, int Count)> items, int total) =>
        items.Select(x => new LabelCountDto
        {
            Label = x.Label,
            Count = x.Count,
            SharePercent = Pct(x.Count, total)
        }).ToList();

    private static void ValidateRange(ReportDateRangeQuery query)
    {
        if (query.From.HasValue && query.To.HasValue && query.From.Value > query.To.Value)
            throw new BadRequestException("Start date ('from') cannot be after end date ('to').");
    }

    // M1: Platform Overview (Current Snapshot)
    public async Task<M1PlatformOverviewReportDto> GetPlatformOverviewAsync(CancellationToken ct = default)
    {
        await LeaseLifecycleHelper.SyncExpiredLeasesAsync(_context, ct);

        var users = await _context.Users
            .AsNoTracking()
            .Select(u => new
            {
                u.AccountStatus,
                u.IsBanned,
                IsAdmin = u.Admin != null,
                IsLandlord = u.Landlord != null,
                IsTenant = u.Tenant != null
            })
            .ToListAsync(ct);

        var propertyStatuses = await _context.RentalProperties
            .AsNoTracking()
            .GroupBy(p => p.Status)
            .Select(g => new { Status = g.Key, Count = g.Count() })
            .OrderByDescending(g => g.Count)
            .ToListAsync(ct);

        var leaseStatuses = await _context.LeaseContracts
            .AsNoTracking()
            .GroupBy(l => l.Status)
            .Select(g => new { Status = g.Key, Count = g.Count() })
            .OrderByDescending(g => g.Count)
            .ToListAsync(ct);

        var totalUsers = users.Count;
        var admins = users.Count(u => u.IsAdmin);
        var landlords = users.Count(u => u.IsLandlord);
        var tenants = users.Count(u => u.IsTenant);
        var bannedUsers = users.Count(u => u.IsBanned || u.AccountStatus == "Banned");
        var inactiveUsers = users.Count(u => !u.IsBanned && (u.AccountStatus == "Suspended" || u.AccountStatus == "Deactivated"));
        var activeUsers = users.Count(u => !u.IsBanned && u.AccountStatus == "Active");

        var totalProps = propertyStatuses.Sum(p => p.Count);
        var totalLeases = leaseStatuses.Sum(l => l.Count);
        var activeLeases = leaseStatuses.FirstOrDefault(l => l.Status == "Active")?.Count ?? 0;
        var pendingTermLeases = leaseStatuses.FirstOrDefault(l => l.Status == "Pending Termination")?.Count ?? 0;

        return new M1PlatformOverviewReportDto
        {
            GeneratedAtUtc = DateTime.UtcNow,
            TotalUsers = totalUsers,
            AdminsCount = admins,
            LandlordsCount = landlords,
            TenantsCount = tenants,
            ActiveUsersCount = activeUsers,
            BannedUsersCount = bannedUsers,
            InactiveUsersCount = inactiveUsers,
            TotalProperties = totalProps,
            TotalLeases = totalLeases,
            ActiveLeasesCount = activeLeases,
            PendingTerminationLeasesCount = pendingTermLeases,
            UsersByRole = ToShareList(
                [("Tenants", tenants), ("Landlords", landlords), ("Admins", admins)],
                totalUsers),
            PropertiesByStatus = ToShareList(
                propertyStatuses.Select(p => (p.Status, p.Count)),
                totalProps),
            LeasesByStatus = ToShareList(
                leaseStatuses.Select(l => (l.Status, l.Count)),
                totalLeases)
        };
    }

    // M2: Revenue & Rent Collection KPIs
    public async Task<M2RevenueCollectionReportDto> GetRevenueCollectionAsync(
        ReportDateRangeQuery query,
        CancellationToken ct = default)
    {
        ValidateRange(query);

        var payQuery = _context.RentPayments
            .AsNoTracking()
            .Where(p => p.Status == "Completed");

        if (query.From.HasValue)
            payQuery = payQuery.Where(p => p.PaymentDate >= query.From.Value);
        if (query.To.HasValue)
            payQuery = payQuery.Where(p => p.PaymentDate <= query.To.Value);

        var payments = await payQuery
            .Select(p => new { p.Method, p.AmountPaid, p.PaymentDate })
            .ToListAsync(ct);

        var invQuery = _context.Invoices
            .AsNoTracking()
            .Where(i => i.Status != "Cancelled");

        if (query.From.HasValue)
            invQuery = invQuery.Where(i => i.IssueDate >= query.From.Value);
        if (query.To.HasValue)
            invQuery = invQuery.Where(i => i.IssueDate <= query.To.Value);

        var invoices = await invQuery
            .Select(i => new
            {
                i.InvoiceId,
                i.IssueDate,
                i.DueDate,
                i.AmountToPay,
                i.Status,
                PaidAmount = i.RentPayments
                    .Where(p => p.Status == "Completed")
                    .Sum(p => (decimal?)p.AmountPaid) ?? 0m
            })
            .ToListAsync(ct);

        var todayUtc = DateOnly.FromDateTime(DateTime.UtcNow);
        var count = payments.Count;
        var totalCollected = count > 0 ? decimal.Round(payments.Sum(p => p.AmountPaid), 2) : 0m;
        var avgPay = count > 0 ? decimal.Round(payments.Average(p => p.AmountPaid), 2) : 0m;
        var minPay = count > 0 ? decimal.Round(payments.Min(p => p.AmountPaid), 2) : 0m;
        var maxPay = count > 0 ? decimal.Round(payments.Max(p => p.AmountPaid), 2) : 0m;

        var totalBilled = decimal.Round(invoices.Sum(i => i.AmountToPay), 2);
        var billedPaid = decimal.Round(invoices.Sum(i => i.PaidAmount), 2);
        var collectionRate = totalBilled > 0m ? decimal.Round((billedPaid / totalBilled) * 100m, 1) : 0m;

        var overdueInvoices = invoices
            .Where(i =>
                i.AmountToPay > i.PaidAmount &&
                (i.Status == "Overdue" ||
                 ((i.Status == "Unpaid" || i.Status == "Partially Paid") && i.DueDate < todayUtc)))
            .ToList();

        var overdueBalance = decimal.Round(
            overdueInvoices.Sum(i => Math.Max(0m, i.AmountToPay - i.PaidAmount)),
            2);

        var byMethod = payments
            .GroupBy(p => p.Method)
            .Select(g => new PaymentMethodSummaryDto
            {
                Method = g.Key,
                Count = g.Count(),
                TotalAmount = decimal.Round(g.Sum(x => x.AmountPaid), 2),
                AverageAmount = decimal.Round(g.Average(x => x.AmountPaid), 2)
            })
            .OrderByDescending(m => m.TotalAmount)
            .ToList();

        var billedByMonth = invoices
            .GroupBy(i => $"{i.IssueDate.Year:D4}-{i.IssueDate.Month:D2}")
            .ToDictionary(g => g.Key, g => g.Sum(x => x.AmountToPay));

        var collectedByMonth = payments
            .GroupBy(p => $"{p.PaymentDate.Year:D4}-{p.PaymentDate.Month:D2}")
            .ToDictionary(g => g.Key, g => g.Sum(x => x.AmountPaid));

        var allMonths = billedByMonth.Keys
            .Union(collectedByMonth.Keys)
            .OrderBy(m => m)
            .Select(ym => new RevenueMonthlyTrendDto
            {
                YearMonth = ym,
                BilledAmount = decimal.Round(billedByMonth.GetValueOrDefault(ym), 2),
                CollectedAmount = decimal.Round(collectedByMonth.GetValueOrDefault(ym), 2)
            })
            .ToList();

        return new M2RevenueCollectionReportDto
        {
            FromDate = query.From,
            ToDate = query.To,
            CompletedPaymentsCount = count,
            TotalCollected = totalCollected,
            AveragePayment = avgPay,
            MinPayment = minPay,
            MaxPayment = maxPay,
            TotalBilled = totalBilled,
            CollectionRatePercent = collectionRate,
            TotalOverdueBalance = overdueBalance,
            OverdueInvoicesCount = overdueInvoices.Count,
            ByPaymentMethod = byMethod,
            MonthlyTrend = allMonths
        };
    }

    // M3: District Pricing Benchmark (Current Snapshot)
    public async Task<M3DistrictPricingReportDto> GetDistrictPricingAsync(CancellationToken ct = default)
    {
        var props = await _context.RentalProperties
            .AsNoTracking()
            .Select(p => new { p.District, p.Price, p.Size })
            .ToListAsync(ct);

        var total = props.Count;
        var districts = props
            .GroupBy(p => string.IsNullOrWhiteSpace(p.District) ? "Unspecified" : p.District.Trim())
            .Select(g =>
            {
                var totalSize = g.Sum(x => x.Size);
                var totalPrice = g.Sum(x => x.Price);
                return new DistrictPricingItemDto
                {
                    District = g.Key,
                    PropertyCount = g.Count(),
                    MinRent = decimal.Round(g.Min(x => x.Price), 2),
                    MaxRent = decimal.Round(g.Max(x => x.Price), 2),
                    AvgRent = decimal.Round(g.Average(x => x.Price), 2),
                    AvgSize = decimal.Round(g.Average(x => x.Size), 1),
                    AvgPricePerSqm = totalSize > 0m ? decimal.Round(totalPrice / totalSize, 2) : 0m
                };
            })
            .OrderByDescending(d => d.AvgRent)
            .ThenBy(d => d.District)
            .ToList();

        return new M3DistrictPricingReportDto
        {
            TotalProperties = total,
            PlatformAvgRent = total > 0 ? decimal.Round(props.Average(p => p.Price), 2) : 0m,
            PlatformMinRent = total > 0 ? decimal.Round(props.Min(p => p.Price), 2) : 0m,
            PlatformMaxRent = total > 0 ? decimal.Round(props.Max(p => p.Price), 2) : 0m,
            PlatformAvgSize = total > 0 ? decimal.Round(props.Average(p => p.Size), 1) : 0m,
            Districts = districts
        };
    }

    // M4: District Occupancy & Inventory (Current Snapshot)
    public async Task<M4DistrictOccupancyReportDto> GetDistrictOccupancyAsync(CancellationToken ct = default)
    {
        await LeaseLifecycleHelper.SyncExpiredLeasesAsync(_context, ct);

        var props = await _context.RentalProperties
            .AsNoTracking()
            .Select(p => new { p.District, p.Status })
            .ToListAsync(ct);

        var districts = props
            .GroupBy(p => string.IsNullOrWhiteSpace(p.District) ? "Unspecified" : p.District.Trim())
            .Select(g =>
            {
                var count = g.Count();
                var rented = g.Count(x => x.Status == "Rented");
                var avail = g.Count(x => x.Status == "Available");
                var maint = g.Count(x => x.Status == "Under Maintenance");
                var pending = g.Count(x => x.Status == "Pending Approval");
                var inactive = g.Count(x => x.Status == "Inactive");

                return new DistrictOccupancyItemDto
                {
                    District = g.Key,
                    TotalProperties = count,
                    RentedCount = rented,
                    AvailableCount = avail,
                    UnderMaintenanceCount = maint,
                    PendingApprovalCount = pending,
                    InactiveCount = inactive,
                    OccupancyRatePercent = Pct(rented, count)
                };
            })
            .OrderByDescending(d => d.OccupancyRatePercent)
            .ThenByDescending(d => d.TotalProperties)
            .ToList();

        var totalProps = props.Count;
        var totalRented = props.Count(p => p.Status == "Rented");
        var totalAvailable = props.Count(p => p.Status == "Available");

        return new M4DistrictOccupancyReportDto
        {
            TotalProperties = totalProps,
            TotalRented = totalRented,
            TotalAvailable = totalAvailable,
            PlatformOccupancyRatePercent = Pct(totalRented, totalProps),
            Districts = districts
        };
    }

    // M5: Platform Three-Way Ratings Benchmark (Current Snapshot)
    public async Task<M5RatingsBenchmarkReportDto> GetRatingsBenchmarkAsync(CancellationToken ct = default)
    {
        var propRatings = await _context.VwRentalPropertyRatings
            .AsNoTracking()
            .Where(r => (r.ReviewCount ?? 0) > 0 && r.AvgRating != null)
            .Select(r => new RatedEntityItemDto
            {
                Name = r.Address,
                Subtitle = r.District,
                AvgRating = r.AvgRating!.Value,
                ReviewCount = r.ReviewCount!.Value
            })
            .ToListAsync(ct);

        var landlordRatings = await _context.VwLandlordRatings
            .AsNoTracking()
            .Where(r => (r.ReviewCount ?? 0) > 0 && r.AvgRating != null)
            .Select(r => new RatedEntityItemDto
            {
                Name = r.LandlordName,
                Subtitle = "Landlord",
                AvgRating = r.AvgRating!.Value,
                ReviewCount = r.ReviewCount!.Value
            })
            .ToListAsync(ct);

        var tenantRatings = await _context.VwTenantRatings
            .AsNoTracking()
            .Where(r => (r.ReviewCount ?? 0) > 0 && r.AvgRating != null)
            .Select(r => new RatedEntityItemDto
            {
                Name = r.TenantName,
                Subtitle = "Tenant",
                AvgRating = r.AvgRating!.Value,
                ReviewCount = r.ReviewCount!.Value
            })
            .ToListAsync(ct);

        static RatingBenchmarkGroupDto BuildStats(string entityType, List<RatedEntityItemDto> rows)
        {
            if (rows.Count == 0)
            {
                return new RatingBenchmarkGroupDto { EntityType = entityType };
            }

            return new RatingBenchmarkGroupDto
            {
                EntityType = entityType,
                RatedCount = rows.Count,
                TotalReviews = rows.Sum(r => r.ReviewCount),
                AvgRating = decimal.Round(rows.Average(r => r.AvgRating), 2),
                MinRating = decimal.Round(rows.Min(r => r.AvgRating), 2),
                MaxRating = decimal.Round(rows.Max(r => r.AvgRating), 2)
            };
        }

        return new M5RatingsBenchmarkReportDto
        {
            PropertiesStats = BuildStats("Properties", propRatings),
            LandlordsStats = BuildStats("Landlords", landlordRatings),
            TenantsStats = BuildStats("Tenants", tenantRatings),
            TopProperties = propRatings.OrderByDescending(r => r.AvgRating).ThenByDescending(r => r.ReviewCount).Take(5).ToList(),
            BottomProperties = propRatings.OrderBy(r => r.AvgRating).ThenByDescending(r => r.ReviewCount).Take(5).ToList(),
            TopLandlords = landlordRatings.OrderByDescending(r => r.AvgRating).ThenByDescending(r => r.ReviewCount).Take(5).ToList(),
            BottomLandlords = landlordRatings.OrderBy(r => r.AvgRating).ThenByDescending(r => r.ReviewCount).Take(5).ToList(),
            TopTenants = tenantRatings.OrderByDescending(r => r.AvgRating).ThenByDescending(r => r.ReviewCount).Take(5).ToList(),
            BottomTenants = tenantRatings.OrderBy(r => r.AvgRating).ThenByDescending(r => r.ReviewCount).Take(5).ToList()
        };
    }

    // M6: Maintenance Operations & Cost KPIs
    public async Task<M6MaintenanceKpisReportDto> GetMaintenanceKpisAsync(
        ReportDateRangeQuery query,
        CancellationToken ct = default)
    {
        ValidateRange(query);

        var reqQuery = _context.MaintenanceRequests.AsNoTracking().AsQueryable();
        if (query.From.HasValue)
            reqQuery = reqQuery.Where(m => m.RequestDate >= query.From.Value);
        if (query.To.HasValue)
            reqQuery = reqQuery.Where(m => m.RequestDate <= query.To.Value);

        var rows = await reqQuery
            .Select(m => new
            {
                m.ReqId,
                m.Status,
                m.RequestDate,
                m.ResolvedDate,
                m.EstimatedCost,
                m.ActualCost,
                District = m.Lease != null ? m.Lease.Application.Property.District : "Unlinked"
            })
            .ToListAsync(ct);

        var reqIds = rows.Select(r => r.ReqId).ToList();
        var recordedExpensesTotal = 0m;
        var expenseByReq = new Dictionary<int, decimal>();

        if (reqIds.Count > 0)
        {
            var expenseRows = await _context.Expenses
                .AsNoTracking()
                .Where(e =>
                    (e.MaintenanceReqId != null && reqIds.Contains(e.MaintenanceReqId.Value)) ||
                    (e.Order != null && e.Order.MaintenanceReqId != null && reqIds.Contains(e.Order.MaintenanceReqId.Value)))
                .Select(e => new
                {
                    ReqId = e.MaintenanceReqId ?? e.Order!.MaintenanceReqId!.Value,
                    e.Amount
                })
                .ToListAsync(ct);

            recordedExpensesTotal = decimal.Round(expenseRows.Sum(e => e.Amount), 2);
            expenseByReq = expenseRows
                .GroupBy(e => e.ReqId)
                .ToDictionary(g => g.Key, g => g.Sum(x => x.Amount));
        }

        var total = rows.Count;
        var openCount = rows.Count(r => r.Status == "Open");
        var inProgressCount = rows.Count(r => r.Status == "In Progress");
        var resolvedCount = rows.Count(r => r.Status == "Resolved");
        var closedCount = rows.Count(r => r.Status == "Closed");

        var resolutionDays = rows
            .Where(r => r.ResolvedDate.HasValue)
            .Select(r => Math.Max(0, r.ResolvedDate!.Value.DayNumber - r.RequestDate.DayNumber))
            .ToList();

        var actualCosts = rows
            .Where(r => r.ActualCost.HasValue)
            .Select(r => r.ActualCost!.Value)
            .ToList();

        var byDistrict = rows
            .GroupBy(r => r.District)
            .Select(g =>
            {
                var effectiveCosts = g
                    .Select(x => x.ActualCost ?? (expenseByReq.TryGetValue(x.ReqId, out var exp) ? exp : (decimal?)null))
                    .Where(c => c.HasValue)
                    .Select(c => c!.Value)
                    .ToList();

                return new DistrictMaintenanceKpiItemDto
                {
                    District = g.Key,
                    RequestCount = g.Count(),
                    ResolvedCount = g.Count(x => x.Status == "Resolved" || x.Status == "Closed"),
                    TotalCost = decimal.Round(effectiveCosts.Sum(), 2),
                    AvgCost = effectiveCosts.Count > 0 ? decimal.Round(effectiveCosts.Average(), 2) : 0m
                };
            })
            .OrderByDescending(d => d.RequestCount)
            .ToList();

        return new M6MaintenanceKpisReportDto
        {
            FromDate = query.From,
            ToDate = query.To,
            TotalRequests = total,
            OpenCount = openCount,
            InProgressCount = inProgressCount,
            ResolvedCount = resolvedCount,
            ClosedCount = closedCount,
            AvgResolutionDays = resolutionDays.Count > 0 ? decimal.Round((decimal)resolutionDays.Average(), 1) : 0m,
            MinResolutionDays = resolutionDays.Count > 0 ? resolutionDays.Min() : 0,
            MaxResolutionDays = resolutionDays.Count > 0 ? resolutionDays.Max() : 0,
            TotalEstimatedCost = decimal.Round(rows.Sum(r => r.EstimatedCost ?? 0m), 2),
            TotalActualCost = decimal.Round(actualCosts.Sum(), 2),
            AvgActualCost = actualCosts.Count > 0 ? decimal.Round(actualCosts.Average(), 2) : 0m,
            MinActualCost = actualCosts.Count > 0 ? decimal.Round(actualCosts.Min(), 2) : 0m,
            MaxActualCost = actualCosts.Count > 0 ? decimal.Round(actualCosts.Max(), 2) : 0m,
            TotalRecordedExpenses = recordedExpensesTotal,
            ByStatus = ToShareList(
                [("Open", openCount), ("In Progress", inProgressCount), ("Resolved", resolvedCount), ("Closed", closedCount)],
                total),
            ByDistrict = byDistrict
        };
    }

    // M7: Service Marketplace & Spend KPIs
    public async Task<M7MarketplaceKpisReportDto> GetMarketplaceKpisAsync(
        ReportDateRangeQuery query,
        CancellationToken ct = default)
    {
        ValidateRange(query);

        var orderQuery = _context.ServiceOrders.AsNoTracking().AsQueryable();
        if (query.From.HasValue)
            orderQuery = orderQuery.Where(o => o.OrderDate >= query.From.Value);
        if (query.To.HasValue)
            orderQuery = orderQuery.Where(o => o.OrderDate <= query.To.Value);

        var orders = await orderQuery
            .Select(o => new
            {
                o.OrderId,
                o.Status,
                OrderTotal = o.OrderItems.Sum(oi => (decimal?)(oi.Quantity * oi.Price)) ?? 0m,
                Items = o.OrderItems.Select(oi => new
                {
                    Category = oi.Package.ServiceCategory,
                    oi.Quantity,
                    oi.Price
                }).ToList()
            })
            .ToListAsync(ct);

        var nonCancelled = orders.Where(o => o.Status != "Cancelled").ToList();
        var orderTotals = nonCancelled.Select(o => o.OrderTotal).ToList();
        var totalValue = decimal.Round(orderTotals.Sum(), 2);

        var allLineItems = nonCancelled.SelectMany(o => o.Items).ToList();
        var categories = allLineItems
            .GroupBy(i => i.Category)
            .Select(g =>
            {
                var spend = g.Sum(x => x.Quantity * x.Price);
                return new MarketplaceCategoryKpiItemDto
                {
                    Category = g.Key,
                    LineItemsCount = g.Count(),
                    TotalQuantity = g.Sum(x => x.Quantity),
                    TotalSpend = decimal.Round(spend, 2),
                    AvgUnitPrice = g.Any() ? decimal.Round(g.Average(x => x.Price), 2) : 0m,
                    SharePercent = Pct(spend, totalValue)
                };
            })
            .OrderByDescending(c => c.TotalSpend)
            .ToList();

        return new M7MarketplaceKpisReportDto
        {
            FromDate = query.From,
            ToDate = query.To,
            TotalOrders = orders.Count,
            CompletedOrders = orders.Count(o => o.Status == "Completed"),
            PendingOrActiveOrders = orders.Count(o => o.Status == "Pending" || o.Status == "Confirmed" || o.Status == "In Progress"),
            CancelledOrders = orders.Count(o => o.Status == "Cancelled"),
            TotalOrderValue = totalValue,
            AvgOrderTotal = orderTotals.Count > 0 ? decimal.Round(orderTotals.Average(), 2) : 0m,
            MinOrderTotal = orderTotals.Count > 0 ? decimal.Round(orderTotals.Min(), 2) : 0m,
            MaxOrderTotal = orderTotals.Count > 0 ? decimal.Round(orderTotals.Max(), 2) : 0m,
            Categories = categories
        };
    }

    // M8: Governance, Complaints, Penalties & Bans KPIs
    public async Task<M8GovernanceKpisReportDto> GetGovernanceKpisAsync(
        ReportDateRangeQuery query,
        CancellationToken ct = default)
    {
        ValidateRange(query);

        DateTime? fromDt = query.From.HasValue ? query.From.Value.ToDateTime(TimeOnly.MinValue) : null;
        DateTime? toExclusive = query.To.HasValue ? query.To.Value.AddDays(1).ToDateTime(TimeOnly.MinValue) : null;

        var complaintQuery = _context.Complaints.AsNoTracking().AsQueryable();
        if (fromDt.HasValue)
            complaintQuery = complaintQuery.Where(c => c.CreatedAt >= fromDt.Value);
        if (toExclusive.HasValue)
            complaintQuery = complaintQuery.Where(c => c.CreatedAt < toExclusive.Value);

        var complaints = await complaintQuery
            .Select(c => new
            {
                c.Status,
                c.FiledBy,
                c.CreatedAt,
                c.ResolvedAt
            })
            .ToListAsync(ct);

        var penaltyQuery = _context.Penalties.AsNoTracking().AsQueryable();
        if (fromDt.HasValue)
            penaltyQuery = penaltyQuery.Where(p => p.IssuedAt >= fromDt.Value);
        if (toExclusive.HasValue)
            penaltyQuery = penaltyQuery.Where(p => p.IssuedAt < toExclusive.Value);

        var penalties = await penaltyQuery
            .Select(p => new
            {
                p.Type,
                p.Amount,
                p.ComplaintId,
                p.IsPermanentBan,
                p.BanEndAt,
                p.BanStatus
            })
            .ToListAsync(ct);

        var nowUtc = DateTime.UtcNow;

        var resolutionHours = complaints
            .Where(c => c.ResolvedAt.HasValue)
            .Select(c => Math.Max(0m, (decimal)(c.ResolvedAt!.Value - c.CreatedAt).TotalHours))
            .ToList();

        var financialPenalties = penalties.Where(p => p.Type != "Ban").ToList();
        var directPenalties = financialPenalties.Where(p => p.ComplaintId == null).ToList();
        var complaintPenalties = financialPenalties.Where(p => p.ComplaintId != null).ToList();
        var bans = penalties.Where(p => p.Type == "Ban").ToList();
        var activeBans = bans
            .Where(b => b.BanStatus == "Active" && (b.IsPermanentBan || !b.BanEndAt.HasValue || b.BanEndAt.Value > nowUtc))
            .ToList();

        var totalComplaints = complaints.Count;
        var openC = complaints.Count(c => c.Status == "Open");
        var progC = complaints.Count(c => c.Status == "In Progress");
        var resC = complaints.Count(c => c.Status == "Resolved");
        var disC = complaints.Count(c => c.Status == "Dismissed");

        var byRole = complaints
            .GroupBy(c => c.FiledBy)
            .Select(g => (Label: g.Key, Count: g.Count()))
            .OrderByDescending(x => x.Count)
            .ToList();

        var totalFinCount = financialPenalties.Count;

        return new M8GovernanceKpisReportDto
        {
            FromDate = query.From,
            ToDate = query.To,
            TotalComplaints = totalComplaints,
            OpenComplaints = openC,
            InProgressComplaints = progC,
            ResolvedComplaints = resC,
            DismissedComplaints = disC,
            AvgComplaintResolutionHours = resolutionHours.Count > 0 ? decimal.Round(resolutionHours.Average(), 1) : 0m,
            MinComplaintResolutionHours = resolutionHours.Count > 0 ? decimal.Round(resolutionHours.Min(), 1) : 0m,
            MaxComplaintResolutionHours = resolutionHours.Count > 0 ? decimal.Round(resolutionHours.Max(), 1) : 0m,
            TotalFinancialPenaltiesCount = totalFinCount,
            TotalFinancialPenaltiesAmount = decimal.Round(financialPenalties.Sum(p => p.Amount), 2),
            AvgFinancialPenaltyAmount = totalFinCount > 0 ? decimal.Round(financialPenalties.Average(p => p.Amount), 2) : 0m,
            MinFinancialPenaltyAmount = totalFinCount > 0 ? decimal.Round(financialPenalties.Min(p => p.Amount), 2) : 0m,
            MaxFinancialPenaltyAmount = totalFinCount > 0 ? decimal.Round(financialPenalties.Max(p => p.Amount), 2) : 0m,
            DirectPenaltiesCount = directPenalties.Count,
            DirectPenaltiesAmount = decimal.Round(directPenalties.Sum(p => p.Amount), 2),
            ComplaintPenaltiesCount = complaintPenalties.Count,
            ComplaintPenaltiesAmount = decimal.Round(complaintPenalties.Sum(p => p.Amount), 2),
            TotalBansIssued = bans.Count,
            ActiveBansCount = activeBans.Count,
            PermanentBansCount = activeBans.Count(b => b.IsPermanentBan),
            TemporaryActiveBansCount = activeBans.Count(b => !b.IsPermanentBan),
            ComplaintsByStatus = ToShareList(
                [("Open", openC), ("In Progress", progC), ("Resolved", resC), ("Dismissed", disC)],
                totalComplaints),
            ComplaintsByRole = ToShareList(byRole, totalComplaints),
            PenaltiesBySource = ToShareList(
                [("Direct", directPenalties.Count), ("Complaint", complaintPenalties.Count)],
                totalFinCount)
        };
    }

    // M9: Landlord Net Income & Expense Benchmark
    public async Task<M9LandlordNetBenchmarkReportDto> GetLandlordNetBenchmarkAsync(
        ReportDateRangeQuery query,
        CancellationToken ct = default)
    {
        ValidateRange(query);

        var landlords = await _context.Landlords
            .AsNoTracking()
            .Select(l => new
            {
                l.UserId,
                FullName = l.User.Fname + " " + l.User.Lname,
                PropertyCount = l.RentalProperties.Count
            })
            .ToListAsync(ct);

        var payQuery = _context.RentPayments
            .AsNoTracking()
            .Where(p => p.Status == "Completed");
        if (query.From.HasValue)
            payQuery = payQuery.Where(p => p.PaymentDate >= query.From.Value);
        if (query.To.HasValue)
            payQuery = payQuery.Where(p => p.PaymentDate <= query.To.Value);

        var rentByLandlord = await payQuery
            .GroupBy(p => p.Invoice.Lease.Application.Property.LandlordId)
            .Select(g => new { LandlordId = g.Key, Total = g.Sum(x => x.AmountPaid) })
            .ToDictionaryAsync(x => x.LandlordId, x => x.Total, ct);

        var expQuery = _context.Expenses.AsNoTracking().AsQueryable();
        if (query.From.HasValue)
            expQuery = expQuery.Where(e => e.ExpenseDate >= query.From.Value);
        if (query.To.HasValue)
            expQuery = expQuery.Where(e => e.ExpenseDate <= query.To.Value);

        var expRows = await expQuery
            .Select(e => new { e.LandlordId, e.Category, e.Amount })
            .ToListAsync(ct);

        var expByLandlord = expRows
            .GroupBy(e => e.LandlordId)
            .ToDictionary(g => g.Key, g => g.Sum(x => x.Amount));

        var totalExpensesAll = expRows.Sum(e => e.Amount);
        var expByCategory = expRows
            .GroupBy(e => e.Category)
            .Select(g =>
            {
                var sum = g.Sum(x => x.Amount);
                return new BenchmarkExpenseCategoryDto
                {
                    Category = g.Key,
                    Count = g.Count(),
                    TotalAmount = decimal.Round(sum, 2),
                    AvgAmount = decimal.Round(g.Average(x => x.Amount), 2),
                    MinAmount = decimal.Round(g.Min(x => x.Amount), 2),
                    MaxAmount = decimal.Round(g.Max(x => x.Amount), 2),
                    SharePercent = Pct(sum, totalExpensesAll)
                };
            })
            .OrderByDescending(c => c.TotalAmount)
            .ToList();

        var landlordItems = landlords
            .Select(l =>
            {
                var rent = rentByLandlord.GetValueOrDefault(l.UserId);
                var exp = expByLandlord.GetValueOrDefault(l.UserId);
                return new LandlordNetBenchmarkItemDto
                {
                    LandlordName = l.FullName,
                    PropertyCount = l.PropertyCount,
                    RentCollected = decimal.Round(rent, 2),
                    TotalExpenses = decimal.Round(exp, 2),
                    NetIncome = decimal.Round(rent - exp, 2)
                };
            })
            .OrderByDescending(x => x.NetIncome)
            .ThenBy(x => x.LandlordName)
            .ToList();

        var netValues = landlordItems.Select(x => x.NetIncome).ToList();
        var totalRent = decimal.Round(landlordItems.Sum(x => x.RentCollected), 2);
        var totalExp = decimal.Round(landlordItems.Sum(x => x.TotalExpenses), 2);

        return new M9LandlordNetBenchmarkReportDto
        {
            FromDate = query.From,
            ToDate = query.To,
            LandlordCount = landlordItems.Count,
            TotalRentCollected = totalRent,
            TotalExpenses = totalExp,
            TotalNetIncome = decimal.Round(totalRent - totalExp, 2),
            AvgLandlordNetIncome = netValues.Count > 0 ? decimal.Round(netValues.Average(), 2) : 0m,
            MinLandlordNetIncome = netValues.Count > 0 ? decimal.Round(netValues.Min(), 2) : 0m,
            MaxLandlordNetIncome = netValues.Count > 0 ? decimal.Round(netValues.Max(), 2) : 0m,
            ExpensesByCategory = expByCategory,
            Landlords = landlordItems
        };
    }

    // M10: Leasing Conversion Funnel
    public async Task<M10LeasingFunnelReportDto> GetLeasingFunnelAsync(
        ReportDateRangeQuery query,
        CancellationToken ct = default)
    {
        ValidateRange(query);

        await LeaseLifecycleHelper.SyncExpiredLeasesAsync(_context, ct);
        await ViewingLifecycleHelper.SyncElapsedViewingsAsync(_context, ct);

        var viewQuery = _context.PropertyViewings.AsNoTracking().AsQueryable();
        if (query.From.HasValue)
            viewQuery = viewQuery.Where(v => v.ViewingDate >= query.From.Value);
        if (query.To.HasValue)
            viewQuery = viewQuery.Where(v => v.ViewingDate <= query.To.Value);

        var viewStatuses = await viewQuery.Select(v => v.Status).ToListAsync(ct);

        var appQuery = _context.RentalApplications.AsNoTracking().AsQueryable();
        if (query.From.HasValue)
            appQuery = appQuery.Where(a => a.ApplicationDate >= query.From.Value);
        if (query.To.HasValue)
            appQuery = appQuery.Where(a => a.ApplicationDate <= query.To.Value);

        var appStatuses = await appQuery.Select(a => a.Status).ToListAsync(ct);

        var leaseQuery = _context.LeaseContracts.AsNoTracking().AsQueryable();
        if (query.From.HasValue)
            leaseQuery = leaseQuery.Where(l => l.StartDate >= query.From.Value);
        if (query.To.HasValue)
            leaseQuery = leaseQuery.Where(l => l.StartDate <= query.To.Value);

        var leases = await leaseQuery
            .Select(l => new
            {
                l.StartDate,
                l.EndDate,
                SecurityDeposit = l.SecurityDeposit ?? 0m,
                l.Status
            })
            .ToListAsync(ct);

        var totalViewings = viewStatuses.Count;
        var completedViewings = viewStatuses.Count(s => s == "Completed");
        var noShowViewings = viewStatuses.Count(s => s == "No-Show");
        var cancelledViewings = viewStatuses.Count(s => s == "Cancelled");
        var scheduledViewings = viewStatuses.Count(s => s == "Scheduled");

        var totalApps = appStatuses.Count;
        var approvedApps = appStatuses.Count(s => s == "Approved");
        var rejectedApps = appStatuses.Count(s => s == "Rejected");
        var pendingApps = appStatuses.Count(s => s == "Pending");
        var withdrawnApps = appStatuses.Count(s => s == "Withdrawn");

        var durations = leases
            .Select(l => Math.Max(0, l.EndDate.DayNumber - l.StartDate.DayNumber))
            .ToList();

        var deposits = leases.Select(l => l.SecurityDeposit).ToList();
        var activeLeases = leases.Count(l => l.Status == "Active" || l.Status == "Pending Termination");

        var funnelBase = Math.Max(1, Math.Max(totalViewings, Math.Max(totalApps, leases.Count)));
        var funnel = new List<FunnelStageItemDto>
        {
            new() { Stage = "Viewings Scheduled", Count = totalViewings, ConversionPercent = Pct(totalViewings, funnelBase) },
            new() { Stage = "Viewings Completed", Count = completedViewings, ConversionPercent = Pct(completedViewings, funnelBase) },
            new() { Stage = "Applications Submitted", Count = totalApps, ConversionPercent = Pct(totalApps, funnelBase) },
            new() { Stage = "Applications Approved", Count = approvedApps, ConversionPercent = Pct(approvedApps, funnelBase) },
            new() { Stage = "Lease Contracts", Count = leases.Count, ConversionPercent = Pct(leases.Count, funnelBase) }
        };

        return new M10LeasingFunnelReportDto
        {
            FromDate = query.From,
            ToDate = query.To,
            TotalViewings = totalViewings,
            CompletedViewings = completedViewings,
            NoShowViewings = noShowViewings,
            CancelledViewings = cancelledViewings,
            ScheduledViewings = scheduledViewings,
            ViewingCompletionRatePercent = Pct(completedViewings, totalViewings),
            ViewingNoShowRatePercent = Pct(noShowViewings, totalViewings),
            TotalApplications = totalApps,
            ApprovedApplications = approvedApps,
            RejectedApplications = rejectedApps,
            PendingApplications = pendingApps,
            WithdrawnApplications = withdrawnApps,
            ApplicationApprovalRatePercent = Pct(approvedApps, totalApps),
            TotalLeases = leases.Count,
            ActiveLeases = activeLeases,
            AvgLeaseDurationDays = durations.Count > 0 ? decimal.Round((decimal)durations.Average(), 1) : 0m,
            MinLeaseDurationDays = durations.Count > 0 ? durations.Min() : 0,
            MaxLeaseDurationDays = durations.Count > 0 ? durations.Max() : 0,
            AvgSecurityDeposit = deposits.Count > 0 ? decimal.Round(deposits.Average(), 2) : 0m,
            MinSecurityDeposit = deposits.Count > 0 ? decimal.Round(deposits.Min(), 2) : 0m,
            MaxSecurityDeposit = deposits.Count > 0 ? decimal.Round(deposits.Max(), 2) : 0m,
            FunnelStages = funnel
        };
    }

    // CSV Export Dispatch for M1 - M10
    public async Task<(byte[] Bytes, string FileName)> ExportCsvAsync(
        string reportKey,
        ReportDateRangeQuery query,
        CancellationToken ct = default)
    {
        var key = reportKey.Trim().ToLowerInvariant();
        _logger.LogInformation("Admin exporting managerial report {ReportKey} as CSV.", key);

        switch (key)
        {
            case "m1":
            case "platform-overview":
                {
                    var r = await GetPlatformOverviewAsync(ct);
                    var rows = r.UsersByRole.Select(x => ("Users by Role", x.Label, x.Count, x.SharePercent))
                        .Concat(r.PropertiesByStatus.Select(x => ("Properties by Status", x.Label, x.Count, x.SharePercent)))
                        .Concat(r.LeasesByStatus.Select(x => ("Leases by Status", x.Label, x.Count, x.SharePercent)))
                        .ToList();
                    var bytes = CsvExportHelper.BuildCsvBytes(rows, [
                        ("Category", x => x.Item1),
                    ("Label", x => x.Label),
                    ("Count", x => x.Count),
                    ("Share %", x => x.SharePercent)
                    ]);
                    return (bytes, CsvExportHelper.BuildSafeFileName("m1-platform-overview"));
                }
            case "m2":
            case "revenue-collection":
                {
                    var r = await GetRevenueCollectionAsync(query, ct);
                    var bytes = CsvExportHelper.BuildCsvBytes(r.ByPaymentMethod, [
                        ("Payment Method", x => x.Method),
                    ("Payments Count", x => x.Count),
                    ("Total Collected (EGP)", x => x.TotalAmount),
                    ("Average Payment (EGP)", x => x.AverageAmount)
                    ]);
                    return (bytes, CsvExportHelper.BuildSafeFileName("m2-revenue-collection"));
                }
            case "m3":
            case "district-pricing":
                {
                    var r = await GetDistrictPricingAsync(ct);
                    var bytes = CsvExportHelper.BuildCsvBytes(r.Districts, [
                        ("District", x => x.District),
                    ("Properties Count", x => x.PropertyCount),
                    ("Min Rent (EGP)", x => x.MinRent),
                    ("Max Rent (EGP)", x => x.MaxRent),
                    ("Avg Rent (EGP)", x => x.AvgRent),
                    ("Avg Size (m2)", x => x.AvgSize),
                    ("Avg Price Per m2 (EGP)", x => x.AvgPricePerSqm)
                    ]);
                    return (bytes, CsvExportHelper.BuildSafeFileName("m3-district-pricing"));
                }
            case "m4":
            case "district-occupancy":
                {
                    var r = await GetDistrictOccupancyAsync(ct);
                    var bytes = CsvExportHelper.BuildCsvBytes(r.Districts, [
                        ("District", x => x.District),
                    ("Total Properties", x => x.TotalProperties),
                    ("Rented", x => x.RentedCount),
                    ("Available", x => x.AvailableCount),
                    ("Under Maintenance", x => x.UnderMaintenanceCount),
                    ("Pending Approval", x => x.PendingApprovalCount),
                    ("Inactive", x => x.InactiveCount),
                    ("Occupancy Rate %", x => x.OccupancyRatePercent)
                    ]);
                    return (bytes, CsvExportHelper.BuildSafeFileName("m4-district-occupancy"));
                }
            case "m5":
            case "ratings-benchmark":
                {
                    var r = await GetRatingsBenchmarkAsync(ct);
                    var rows = r.TopProperties.Select(x => ("Top Properties", x.Name, x.Subtitle ?? "", x.AvgRating, x.ReviewCount))
                        .Concat(r.BottomProperties.Select(x => ("Bottom Properties", x.Name, x.Subtitle ?? "", x.AvgRating, x.ReviewCount)))
                        .Concat(r.TopLandlords.Select(x => ("Top Landlords", x.Name, x.Subtitle ?? "", x.AvgRating, x.ReviewCount)))
                        .Concat(r.BottomLandlords.Select(x => ("Bottom Landlords", x.Name, x.Subtitle ?? "", x.AvgRating, x.ReviewCount)))
                        .Concat(r.TopTenants.Select(x => ("Top Tenants", x.Name, x.Subtitle ?? "", x.AvgRating, x.ReviewCount)))
                        .Concat(r.BottomTenants.Select(x => ("Bottom Tenants", x.Name, x.Subtitle ?? "", x.AvgRating, x.ReviewCount)))
                        .ToList();
                    var bytes = CsvExportHelper.BuildCsvBytes(rows, [
                        ("Benchmark Group", x => x.Item1),
                    ("Entity Name", x => x.Name),
                    ("Detail", x => x.Item3),
                    ("Average Rating", x => x.AvgRating),
                    ("Review Count", x => x.ReviewCount)
                    ]);
                    return (bytes, CsvExportHelper.BuildSafeFileName("m5-ratings-benchmark"));
                }
            case "m6":
            case "maintenance-kpis":
                {
                    var r = await GetMaintenanceKpisAsync(query, ct);
                    var bytes = CsvExportHelper.BuildCsvBytes(r.ByDistrict, [
                        ("District", x => x.District),
                    ("Total Requests", x => x.RequestCount),
                    ("Resolved/Closed", x => x.ResolvedCount),
                    ("Total Cost (EGP)", x => x.TotalCost),
                    ("Avg Actual Cost (EGP)", x => x.AvgCost)
                    ]);
                    return (bytes, CsvExportHelper.BuildSafeFileName("m6-maintenance-kpis"));
                }
            case "m7":
            case "marketplace-kpis":
                {
                    var r = await GetMarketplaceKpisAsync(query, ct);
                    var bytes = CsvExportHelper.BuildCsvBytes(r.Categories, [
                        ("Service Category", x => x.Category),
                    ("Order Line Items", x => x.LineItemsCount),
                    ("Total Quantity", x => x.TotalQuantity),
                    ("Total Spend (EGP)", x => x.TotalSpend),
                    ("Avg Unit Price (EGP)", x => x.AvgUnitPrice),
                    ("Spend Share %", x => x.SharePercent)
                    ]);
                    return (bytes, CsvExportHelper.BuildSafeFileName("m7-marketplace-kpis"));
                }
            case "m8":
            case "governance-kpis":
                {
                    var r = await GetGovernanceKpisAsync(query, ct);
                    var rows = r.ComplaintsByStatus.Select(x => ("Complaints by Status", x.Label, x.Count, x.SharePercent))
                        .Concat(r.ComplaintsByRole.Select(x => ("Complaints by Filed Role", x.Label, x.Count, x.SharePercent)))
                        .Concat(r.PenaltiesBySource.Select(x => ("Financial Penalties by Source", x.Label, x.Count, x.SharePercent)))
                        .ToList();
                    var bytes = CsvExportHelper.BuildCsvBytes(rows, [
                        ("Dimension", x => x.Item1),
                    ("Label", x => x.Label),
                    ("Count", x => x.Count),
                    ("Share %", x => x.SharePercent)
                    ]);
                    return (bytes, CsvExportHelper.BuildSafeFileName("m8-governance-kpis"));
                }
            case "m9":
            case "landlord-net-benchmark":
                {
                    var r = await GetLandlordNetBenchmarkAsync(query, ct);
                    var bytes = CsvExportHelper.BuildCsvBytes(r.Landlords, [
                        ("Landlord Name", x => x.LandlordName),
                    ("Properties Count", x => x.PropertyCount),
                    ("Rent Collected (EGP)", x => x.RentCollected),
                    ("Total Expenses (EGP)", x => x.TotalExpenses),
                    ("Net Income (EGP)", x => x.NetIncome)
                    ]);
                    return (bytes, CsvExportHelper.BuildSafeFileName("m9-landlord-net-benchmark"));
                }
            case "m10":
            case "leasing-funnel":
                {
                    var r = await GetLeasingFunnelAsync(query, ct);
                    var bytes = CsvExportHelper.BuildCsvBytes(r.FunnelStages, [
                        ("Funnel Stage", x => x.Stage),
                    ("Count", x => x.Count),
                    ("Conversion %", x => x.ConversionPercent)
                    ]);
                    return (bytes, CsvExportHelper.BuildSafeFileName("m10-leasing-funnel"));
                }
            default:
                throw new NotFoundException($"Unknown managerial report key '{reportKey}'.");
        }
    }
}
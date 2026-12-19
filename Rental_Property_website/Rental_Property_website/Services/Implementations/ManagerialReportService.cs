using Microsoft.EntityFrameworkCore;
using Rental_Property_website.Data;
using Rental_Property_website.DTOs.Reports;
using Rental_Property_website.Exceptions;
using Rental_Property_website.Services.Interfaces;

namespace Rental_Property_website.Services.Implementations
{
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

        private sealed class LabelCountInput
        {
            public string Label { get; init; } = string.Empty;
            public int Count { get; init; }
        }

        private sealed class CategorizedShareCsvRow
        {
            public string Category { get; init; } = string.Empty;
            public string Label { get; init; } = string.Empty;
            public int Count { get; init; }
            public decimal SharePercent { get; init; }
        }

        private sealed class RatingBenchmarkCsvRow
        {
            public string BenchmarkGroup { get; init; } = string.Empty;
            public string EntityName { get; init; } = string.Empty;
            public string Detail { get; init; } = string.Empty;
            public decimal AvgRating { get; init; }
            public int ReviewCount { get; init; }
        }

        private static decimal Pct(decimal part, decimal total)
        {
            if (total <= 0m)
            {
                return 0m;
            }

            return decimal.Round((part / total) * 100m, 1);
        }

        private static List<LabelCountDto> ToShareList(IEnumerable<LabelCountInput> items, int total)
        {
            var result = new List<LabelCountDto>();
            foreach (var item in items)
            {
                result.Add(new LabelCountDto
                {
                    Label = item.Label,
                    Count = item.Count,
                    SharePercent = Pct(item.Count, total)
                });
            }

            return result;
        }

        private static string NormalizeGroupLabel(string? value, string fallback)
        {
            if (string.IsNullOrWhiteSpace(value))
            {
                return fallback;
            }

            return value.Trim();
        }

        private static RatingBenchmarkGroupDto BuildRatingStats(string entityType, List<RatedEntityItemDto> rows)
        {
            if (rows.Count == 0)
            {
                return new RatingBenchmarkGroupDto { EntityType = entityType };
            }

            var totalReviews = rows.Sum(r => r.ReviewCount);
            var weightedAvg = 0m;
            if (totalReviews > 0)
            {
                var weightedSum = rows.Sum(r => r.AvgRating * r.ReviewCount);
                weightedAvg = decimal.Round(weightedSum / totalReviews, 2);
            }

            return new RatingBenchmarkGroupDto
            {
                EntityType = entityType,
                RatedCount = rows.Count,
                TotalReviews = totalReviews,
                AvgRating = weightedAvg,
                MinRating = decimal.Round(rows.Min(r => r.AvgRating), 2),
                MaxRating = decimal.Round(rows.Max(r => r.AvgRating), 2)
            };
        }

        private static void ValidateRange(ReportDateRangeQuery query)
        {
            if (query.From.HasValue && query.To.HasValue && query.From.Value > query.To.Value)
            {
                throw new BadRequestException("Start date ('from') cannot be after end date ('to').");
            }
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

            var roleInputs = new List<LabelCountInput>
            {
                new LabelCountInput { Label = "Tenants", Count = tenants },
                new LabelCountInput { Label = "Landlords", Count = landlords },
                new LabelCountInput { Label = "Admins", Count = admins }
            };

            var propertyStatusInputs = propertyStatuses
                .Select(p => new LabelCountInput { Label = p.Status, Count = p.Count })
                .ToList();

            var leaseStatusInputs = leaseStatuses
                .Select(l => new LabelCountInput { Label = l.Status, Count = l.Count })
                .ToList();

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
                UsersByRole = ToShareList(roleInputs, totalUsers),
                PropertiesByStatus = ToShareList(propertyStatusInputs, totalProps),
                LeasesByStatus = ToShareList(leaseStatusInputs, totalLeases)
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
            {
                payQuery = payQuery.Where(p => p.PaymentDate >= query.From.Value);
            }

            if (query.To.HasValue)
            {
                payQuery = payQuery.Where(p => p.PaymentDate <= query.To.Value);
            }

            var payments = await payQuery
                .Select(p => new { p.Method, p.AmountPaid, p.PaymentDate })
                .ToListAsync(ct);

            var invQuery = _context.Invoices
                .AsNoTracking()
                .Where(i => i.Status != "Cancelled");

            if (query.From.HasValue)
            {
                invQuery = invQuery.Where(i => i.IssueDate >= query.From.Value);
            }

            if (query.To.HasValue)
            {
                invQuery = invQuery.Where(i => i.IssueDate <= query.To.Value);
            }

            var rawInvoices = await invQuery
                .Select(i => new
                {
                    i.InvoiceId,
                    i.IssueDate,
                    i.DueDate,
                    i.AmountToPay,
                    i.Status
                })
                .ToListAsync(ct);

            var paidByInvoice = new Dictionary<int, decimal>();
            if (rawInvoices.Count > 0)
            {
                var invoiceIds = rawInvoices.Select(i => i.InvoiceId).ToList();
                var invPaidQuery = _context.RentPayments
                    .AsNoTracking()
                    .Where(p => p.Status == "Completed" && invoiceIds.Contains(p.InvoiceId));

                if (query.To.HasValue)
                {
                    invPaidQuery = invPaidQuery.Where(p => p.PaymentDate <= query.To.Value);
                }

                paidByInvoice = await invPaidQuery
                    .GroupBy(p => p.InvoiceId)
                    .Select(g => new { InvoiceId = g.Key, Paid = g.Sum(x => x.AmountPaid) })
                    .ToDictionaryAsync(x => x.InvoiceId, x => x.Paid, ct);
            }

            var invoices = rawInvoices
                .Select(i => new
                {
                    i.InvoiceId,
                    i.IssueDate,
                    i.DueDate,
                    i.AmountToPay,
                    i.Status,
                    PaidAmount = paidByInvoice.GetValueOrDefault(i.InvoiceId)
                })
                .ToList();

            var todayLocal = AppClock.LocalToday;
            var count = payments.Count;

            var totalCollected = 0m;
            var avgPay = 0m;
            var minPay = 0m;
            var maxPay = 0m;
            if (count > 0)
            {
                totalCollected = decimal.Round(payments.Sum(p => p.AmountPaid), 2);
                avgPay = decimal.Round(payments.Average(p => p.AmountPaid), 2);
                minPay = decimal.Round(payments.Min(p => p.AmountPaid), 2);
                maxPay = decimal.Round(payments.Max(p => p.AmountPaid), 2);
            }

            var totalBilled = decimal.Round(invoices.Sum(i => i.AmountToPay), 2);
            var billedPaid = decimal.Round(invoices.Sum(i => i.PaidAmount), 2);
            var collectionRate = Pct(billedPaid, totalBilled);

            var overdueInvoices = invoices
                .Where(i =>
                    i.AmountToPay > i.PaidAmount
                    && (i.Status == "Overdue"
                        || ((i.Status == "Unpaid" || i.Status == "Partially Paid") && i.DueDate < todayLocal)))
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
            var districtGroups = props.GroupBy(
                p => NormalizeGroupLabel(p.District, "Unspecified"),
                StringComparer.OrdinalIgnoreCase);

            var districts = new List<DistrictPricingItemDto>();
            foreach (var group in districtGroups)
            {
                var districtLabel = NormalizeGroupLabel(group.First().District, "Unspecified");
                var totalSize = group.Sum(x => x.Size);
                var totalPrice = group.Sum(x => x.Price);
                var avgPricePerSqm = 0m;
                if (totalSize > 0m)
                {
                    avgPricePerSqm = decimal.Round(totalPrice / totalSize, 2);
                }

                districts.Add(new DistrictPricingItemDto
                {
                    District = districtLabel,
                    PropertyCount = group.Count(),
                    MinRent = decimal.Round(group.Min(x => x.Price), 2),
                    MaxRent = decimal.Round(group.Max(x => x.Price), 2),
                    AvgRent = decimal.Round(group.Average(x => x.Price), 2),
                    AvgSize = decimal.Round(group.Average(x => x.Size), 1),
                    AvgPricePerSqm = avgPricePerSqm
                });
            }

            districts = districts
                .OrderByDescending(d => d.AvgRent)
                .ThenBy(d => d.District, StringComparer.OrdinalIgnoreCase)
                .ToList();

            var platformAvgRent = 0m;
            var platformMinRent = 0m;
            var platformMaxRent = 0m;
            var platformAvgSize = 0m;
            if (total > 0)
            {
                platformAvgRent = decimal.Round(props.Average(p => p.Price), 2);
                platformMinRent = decimal.Round(props.Min(p => p.Price), 2);
                platformMaxRent = decimal.Round(props.Max(p => p.Price), 2);
                platformAvgSize = decimal.Round(props.Average(p => p.Size), 1);
            }

            return new M3DistrictPricingReportDto
            {
                TotalProperties = total,
                PlatformAvgRent = platformAvgRent,
                PlatformMinRent = platformMinRent,
                PlatformMaxRent = platformMaxRent,
                PlatformAvgSize = platformAvgSize,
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

            var districtGroups = props.GroupBy(
                p => NormalizeGroupLabel(p.District, "Unspecified"),
                StringComparer.OrdinalIgnoreCase);

            var districts = new List<DistrictOccupancyItemDto>();
            foreach (var group in districtGroups)
            {
                var districtLabel = NormalizeGroupLabel(group.First().District, "Unspecified");
                var count = group.Count();
                var rented = group.Count(x => x.Status == "Rented");
                var avail = group.Count(x => x.Status == "Available");
                var maint = group.Count(x => x.Status == "Under Maintenance");
                var pending = group.Count(x => x.Status == "Pending Approval");
                var inactive = group.Count(x => x.Status == "Inactive");

                districts.Add(new DistrictOccupancyItemDto
                {
                    District = districtLabel,
                    TotalProperties = count,
                    RentedCount = rented,
                    AvailableCount = avail,
                    UnderMaintenanceCount = maint,
                    PendingApprovalCount = pending,
                    InactiveCount = inactive,
                    OccupancyRatePercent = Pct(rented, count)
                });
            }

            districts = districts
                .OrderByDescending(d => d.OccupancyRatePercent)
                .ThenByDescending(d => d.TotalProperties)
                .ThenBy(d => d.District, StringComparer.OrdinalIgnoreCase)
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

            return new M5RatingsBenchmarkReportDto
            {
                PropertiesStats = BuildRatingStats("Properties", propRatings),
                LandlordsStats = BuildRatingStats("Landlords", landlordRatings),
                TenantsStats = BuildRatingStats("Tenants", tenantRatings),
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

            var reqQuery = _context.MaintenanceRequests
                .AsNoTracking()
                .AsQueryable();

            if (query.From.HasValue)
            {
                reqQuery = reqQuery.Where(m => m.RequestDate >= query.From.Value);
            }

            if (query.To.HasValue)
            {
                reqQuery = reqQuery.Where(m => m.RequestDate <= query.To.Value);
            }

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

            if (reqIds.Count > 0)
            {
                var expenseAmounts = await _context.Expenses
                    .AsNoTracking()
                    .Where(e =>
                        (e.MaintenanceReqId != null && reqIds.Contains(e.MaintenanceReqId.Value))
                        || (e.Order != null && e.Order.MaintenanceReqId != null && reqIds.Contains(e.Order.MaintenanceReqId.Value)))
                    .Select(e => e.Amount)
                    .ToListAsync(ct);

                recordedExpensesTotal = decimal.Round(expenseAmounts.Sum(), 2);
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

            var districtGroups = rows.GroupBy(
                r => NormalizeGroupLabel(r.District, "Unlinked"),
                StringComparer.OrdinalIgnoreCase);

            var byDistrict = new List<DistrictMaintenanceKpiItemDto>();
            foreach (var group in districtGroups)
            {
                var districtLabel = NormalizeGroupLabel(group.First().District, "Unlinked");
                var districtActualCosts = group
                    .Where(item => item.ActualCost.HasValue)
                    .Select(item => item.ActualCost!.Value)
                    .ToList();

                var avgDistrictCost = 0m;
                if (districtActualCosts.Count > 0)
                {
                    avgDistrictCost = decimal.Round(districtActualCosts.Average(), 2);
                }

                byDistrict.Add(new DistrictMaintenanceKpiItemDto
                {
                    District = districtLabel,
                    RequestCount = group.Count(),
                    ResolvedCount = group.Count(x => x.Status == "Resolved" || x.Status == "Closed"),
                    TotalCost = decimal.Round(districtActualCosts.Sum(), 2),
                    AvgCost = avgDistrictCost
                });
            }

            byDistrict = byDistrict
                .OrderByDescending(d => d.RequestCount)
                .ThenBy(d => d.District, StringComparer.OrdinalIgnoreCase)
                .ToList();

            var avgResolutionDays = 0m;
            var minResolutionDays = 0;
            var maxResolutionDays = 0;
            if (resolutionDays.Count > 0)
            {
                avgResolutionDays = decimal.Round((decimal)resolutionDays.Average(), 1);
                minResolutionDays = resolutionDays.Min();
                maxResolutionDays = resolutionDays.Max();
            }

            var avgActualCost = 0m;
            var minActualCost = 0m;
            var maxActualCost = 0m;
            if (actualCosts.Count > 0)
            {
                avgActualCost = decimal.Round(actualCosts.Average(), 2);
                minActualCost = decimal.Round(actualCosts.Min(), 2);
                maxActualCost = decimal.Round(actualCosts.Max(), 2);
            }

            var statusInputs = new List<LabelCountInput>
            {
                new LabelCountInput { Label = "Open", Count = openCount },
                new LabelCountInput { Label = "In Progress", Count = inProgressCount },
                new LabelCountInput { Label = "Resolved", Count = resolvedCount },
                new LabelCountInput { Label = "Closed", Count = closedCount }
            }
            .Where(s => s.Count > 0)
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
                AvgResolutionDays = avgResolutionDays,
                MinResolutionDays = minResolutionDays,
                MaxResolutionDays = maxResolutionDays,
                TotalEstimatedCost = decimal.Round(rows.Sum(r => r.EstimatedCost ?? 0m), 2),
                TotalActualCost = decimal.Round(actualCosts.Sum(), 2),
                AvgActualCost = avgActualCost,
                MinActualCost = minActualCost,
                MaxActualCost = maxActualCost,
                TotalRecordedExpenses = recordedExpensesTotal,
                ByStatus = ToShareList(statusInputs, total),
                ByDistrict = byDistrict
            };
        }

        // M7: Service Marketplace & Spend KPIs
        public async Task<M7MarketplaceKpisReportDto> GetMarketplaceKpisAsync(
            ReportDateRangeQuery query,
            CancellationToken ct = default)
        {
            ValidateRange(query);

            var orderQuery = _context.ServiceOrders
                .AsNoTracking()
                .AsQueryable();

            if (query.From.HasValue)
            {
                orderQuery = orderQuery.Where(o => o.OrderDate >= query.From.Value);
            }

            if (query.To.HasValue)
            {
                orderQuery = orderQuery.Where(o => o.OrderDate <= query.To.Value);
            }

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
            var categoryGroups = allLineItems.GroupBy(
                i => NormalizeGroupLabel(i.Category, "Uncategorized"),
                StringComparer.OrdinalIgnoreCase);

            var categories = new List<MarketplaceCategoryKpiItemDto>();
            foreach (var group in categoryGroups)
            {
                var categoryLabel = NormalizeGroupLabel(group.First().Category, "Uncategorized");
                var spend = group.Sum(x => x.Quantity * x.Price);
                var avgUnitPrice = 0m;
                if (group.Any())
                {
                    avgUnitPrice = decimal.Round(group.Average(x => x.Price), 2);
                }

                categories.Add(new MarketplaceCategoryKpiItemDto
                {
                    Category = categoryLabel,
                    LineItemsCount = group.Count(),
                    TotalQuantity = group.Sum(x => x.Quantity),
                    TotalSpend = decimal.Round(spend, 2),
                    AvgUnitPrice = avgUnitPrice,
                    SharePercent = Pct(spend, totalValue)
                });
            }

            categories = categories
                .OrderByDescending(c => c.TotalSpend)
                .ThenBy(c => c.Category, StringComparer.OrdinalIgnoreCase)
                .ToList();

            var avgOrderTotal = 0m;
            var minOrderTotal = 0m;
            var maxOrderTotal = 0m;
            if (orderTotals.Count > 0)
            {
                avgOrderTotal = decimal.Round(orderTotals.Average(), 2);
                minOrderTotal = decimal.Round(orderTotals.Min(), 2);
                maxOrderTotal = decimal.Round(orderTotals.Max(), 2);
            }

            return new M7MarketplaceKpisReportDto
            {
                FromDate = query.From,
                ToDate = query.To,
                TotalOrders = orders.Count,
                CompletedOrders = orders.Count(o => o.Status == "Completed"),
                PendingOrActiveOrders = orders.Count(o => o.Status == "Pending" || o.Status == "Confirmed" || o.Status == "In Progress"),
                CancelledOrders = orders.Count(o => o.Status == "Cancelled"),
                TotalOrderValue = totalValue,
                AvgOrderTotal = avgOrderTotal,
                MinOrderTotal = minOrderTotal,
                MaxOrderTotal = maxOrderTotal,
                Categories = categories
            };
        }

        // M8: Governance, Complaints, Penalties & Bans KPIs
        public async Task<M8GovernanceKpisReportDto> GetGovernanceKpisAsync(
            ReportDateRangeQuery query,
            CancellationToken ct = default)
        {
            ValidateRange(query);

            DateTime? fromDt = null;
            if (query.From.HasValue)
            {
                fromDt = query.From.Value.ToDateTime(TimeOnly.MinValue);
            }

            DateTime? toExclusive = null;
            if (query.To.HasValue)
            {
                toExclusive = query.To.Value.AddDays(1).ToDateTime(TimeOnly.MinValue);
            }

            var complaintQuery = _context.Complaints
                .AsNoTracking()
                .AsQueryable();

            if (fromDt.HasValue)
            {
                complaintQuery = complaintQuery.Where(c => c.CreatedAt >= fromDt.Value);
            }

            if (toExclusive.HasValue)
            {
                complaintQuery = complaintQuery.Where(c => c.CreatedAt < toExclusive.Value);
            }

            var complaints = await complaintQuery
                .Select(c => new
                {
                    c.Status,
                    c.FiledBy,
                    c.CreatedAt,
                    c.ResolvedAt
                })
                .ToListAsync(ct);

            var penaltyQuery = _context.Penalties
                .AsNoTracking()
                .AsQueryable();

            if (fromDt.HasValue)
            {
                penaltyQuery = penaltyQuery.Where(p => p.IssuedAt >= fromDt.Value);
            }

            if (toExclusive.HasValue)
            {
                penaltyQuery = penaltyQuery.Where(p => p.IssuedAt < toExclusive.Value);
            }

            var penalties = await penaltyQuery
                .Select(p => new
                {
                    p.Type,
                    p.Amount,
                    p.ComplaintId,
                    p.Source
                })
                .ToListAsync(ct);

            var allBans = await _context.Penalties
                .AsNoTracking()
                .Where(p => p.Type == "Ban")
                .Select(p => new
                {
                    p.Type,
                    p.IsPermanentBan,
                    p.BanEndAt,
                    p.BanStatus,
                    UserIsBanned = p.Tenant != null
                        ? p.Tenant.User.IsBanned
                        : (p.Landlord != null && p.Landlord.User.IsBanned)
                })
                .ToListAsync(ct);

            var nowUtc = AppClock.UtcNowSeconds;

            var resolutionHours = complaints
                .Where(c => c.ResolvedAt.HasValue)
                .Select(c => Math.Max(0m, (decimal)(c.ResolvedAt!.Value - c.CreatedAt).TotalHours))
                .ToList();

            var financialPenalties = penalties.Where(p => p.Type != "Ban").ToList();
            var directPenalties = new List<decimal>();
            var complaintPenalties = new List<decimal>();

            foreach (var fp in financialPenalties)
            {
                var source = fp.Source;
                if (string.IsNullOrWhiteSpace(source))
                {
                    if (fp.ComplaintId.HasValue)
                    {
                        source = "Complaint";
                    }
                    else
                    {
                        source = "Direct";
                    }
                }

                if (string.Equals(source, "Complaint", StringComparison.OrdinalIgnoreCase))
                {
                    complaintPenalties.Add(fp.Amount);
                }
                else
                {
                    directPenalties.Add(fp.Amount);
                }
            }

            var bansIssuedInRange = penalties.Count(p => p.Type == "Ban");

            var activeBansCount = 0;
            var permanentBansCount = 0;
            var temporaryActiveBansCount = 0;

            foreach (var b in allBans)
            {
                if (!string.Equals(b.Type, "Ban", StringComparison.OrdinalIgnoreCase))
                {
                    continue;
                }

                var effectiveBanStatus = b.BanStatus;
                if (string.IsNullOrWhiteSpace(effectiveBanStatus))
                {
                    effectiveBanStatus = "Active";
                }

                var isNotExpired = b.IsPermanentBan || !b.BanEndAt.HasValue || b.BanEndAt.Value > nowUtc;
                if (string.Equals(effectiveBanStatus, "Active", StringComparison.OrdinalIgnoreCase)
                    && isNotExpired
                    && b.UserIsBanned)
                {
                    activeBansCount++;
                    if (b.IsPermanentBan)
                    {
                        permanentBansCount++;
                    }
                    else
                    {
                        temporaryActiveBansCount++;
                    }
                }
            }

            var totalComplaints = complaints.Count;
            var openC = complaints.Count(c => c.Status == "Open");
            var progC = complaints.Count(c => c.Status == "In Progress");
            var resC = complaints.Count(c => c.Status == "Resolved");
            var disC = complaints.Count(c => c.Status == "Dismissed");

            var byRole = complaints
                .GroupBy(c => c.FiledBy)
                .Select(g => new LabelCountInput { Label = g.Key, Count = g.Count() })
                .Where(x => x.Count > 0)
                .OrderByDescending(x => x.Count)
                .ThenBy(x => x.Label, StringComparer.OrdinalIgnoreCase)
                .ToList();

            var totalFinCount = financialPenalties.Count;

            var avgResHours = 0m;
            var minResHours = 0m;
            var maxResHours = 0m;
            if (resolutionHours.Count > 0)
            {
                avgResHours = decimal.Round(resolutionHours.Average(), 1);
                minResHours = decimal.Round(resolutionHours.Min(), 1);
                maxResHours = decimal.Round(resolutionHours.Max(), 1);
            }

            var avgPenaltyAmount = 0m;
            var minPenaltyAmount = 0m;
            var maxPenaltyAmount = 0m;
            if (totalFinCount > 0)
            {
                avgPenaltyAmount = decimal.Round(financialPenalties.Average(p => p.Amount), 2);
                minPenaltyAmount = decimal.Round(financialPenalties.Min(p => p.Amount), 2);
                maxPenaltyAmount = decimal.Round(financialPenalties.Max(p => p.Amount), 2);
            }

            var complaintStatusInputs = new List<LabelCountInput>
            {
                new LabelCountInput { Label = "Open", Count = openC },
                new LabelCountInput { Label = "In Progress", Count = progC },
                new LabelCountInput { Label = "Resolved", Count = resC },
                new LabelCountInput { Label = "Dismissed", Count = disC }
            }
            .Where(x => x.Count > 0)
            .ToList();

            var penaltySourceInputs = new List<LabelCountInput>
            {
                new LabelCountInput { Label = "Direct", Count = directPenalties.Count },
                new LabelCountInput { Label = "Complaint", Count = complaintPenalties.Count }
            }
            .Where(x => x.Count > 0)
            .ToList();

            return new M8GovernanceKpisReportDto
            {
                FromDate = query.From,
                ToDate = query.To,
                TotalComplaints = totalComplaints,
                OpenComplaints = openC,
                InProgressComplaints = progC,
                ResolvedComplaints = resC,
                DismissedComplaints = disC,
                AvgComplaintResolutionHours = avgResHours,
                MinComplaintResolutionHours = minResHours,
                MaxComplaintResolutionHours = maxResHours,
                TotalFinancialPenaltiesCount = totalFinCount,
                TotalFinancialPenaltiesAmount = decimal.Round(financialPenalties.Sum(p => p.Amount), 2),
                AvgFinancialPenaltyAmount = avgPenaltyAmount,
                MinFinancialPenaltyAmount = minPenaltyAmount,
                MaxFinancialPenaltyAmount = maxPenaltyAmount,
                DirectPenaltiesCount = directPenalties.Count,
                DirectPenaltiesAmount = decimal.Round(directPenalties.Sum(), 2),
                ComplaintPenaltiesCount = complaintPenalties.Count,
                ComplaintPenaltiesAmount = decimal.Round(complaintPenalties.Sum(), 2),
                TotalBansIssued = bansIssuedInRange,
                ActiveBansCount = activeBansCount,
                PermanentBansCount = permanentBansCount,
                TemporaryActiveBansCount = temporaryActiveBansCount,
                ComplaintsByStatus = ToShareList(complaintStatusInputs, totalComplaints),
                ComplaintsByRole = ToShareList(byRole, totalComplaints),
                PenaltiesBySource = ToShareList(penaltySourceInputs, totalFinCount)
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
            {
                payQuery = payQuery.Where(p => p.PaymentDate >= query.From.Value);
            }

            if (query.To.HasValue)
            {
                payQuery = payQuery.Where(p => p.PaymentDate <= query.To.Value);
            }

            var rentByLandlord = await payQuery
                .GroupBy(p => p.Invoice.Lease.Application.Property.LandlordId)
                .Select(g => new { LandlordId = g.Key, Total = g.Sum(x => x.AmountPaid) })
                .ToDictionaryAsync(x => x.LandlordId, x => x.Total, ct);

            var expQuery = _context.Expenses
                .AsNoTracking()
                .AsQueryable();

            if (query.From.HasValue)
            {
                expQuery = expQuery.Where(e => e.ExpenseDate >= query.From.Value);
            }

            if (query.To.HasValue)
            {
                expQuery = expQuery.Where(e => e.ExpenseDate <= query.To.Value);
            }

            var expRows = await expQuery
                .Select(e => new { e.LandlordId, e.Category, e.Amount })
                .ToListAsync(ct);

            var expByLandlord = expRows
                .GroupBy(e => e.LandlordId)
                .ToDictionary(g => g.Key, g => g.Sum(x => x.Amount));

            var totalExpensesAll = expRows.Sum(e => e.Amount);
            var expByCategory = new List<BenchmarkExpenseCategoryDto>();
            foreach (var group in expRows.GroupBy(e => e.Category))
            {
                var sum = group.Sum(x => x.Amount);
                expByCategory.Add(new BenchmarkExpenseCategoryDto
                {
                    Category = group.Key,
                    Count = group.Count(),
                    TotalAmount = decimal.Round(sum, 2),
                    AvgAmount = decimal.Round(group.Average(x => x.Amount), 2),
                    MinAmount = decimal.Round(group.Min(x => x.Amount), 2),
                    MaxAmount = decimal.Round(group.Max(x => x.Amount), 2),
                    SharePercent = Pct(sum, totalExpensesAll)
                });
            }

            expByCategory = expByCategory
                .OrderByDescending(c => c.TotalAmount)
                .ToList();

            var landlordItems = new List<LandlordNetBenchmarkItemDto>();
            foreach (var landlord in landlords)
            {
                var rent = rentByLandlord.GetValueOrDefault(landlord.UserId);
                var exp = expByLandlord.GetValueOrDefault(landlord.UserId);
                landlordItems.Add(new LandlordNetBenchmarkItemDto
                {
                    LandlordName = landlord.FullName,
                    PropertyCount = landlord.PropertyCount,
                    RentCollected = decimal.Round(rent, 2),
                    TotalExpenses = decimal.Round(exp, 2),
                    NetIncome = decimal.Round(rent - exp, 2)
                });
            }

            landlordItems = landlordItems
                .OrderByDescending(x => x.NetIncome)
                .ThenBy(x => x.LandlordName)
                .ToList();

            var netValues = landlordItems.Select(x => x.NetIncome).ToList();
            var totalRent = decimal.Round(landlordItems.Sum(x => x.RentCollected), 2);
            var totalExp = decimal.Round(landlordItems.Sum(x => x.TotalExpenses), 2);

            var avgNetIncome = 0m;
            var minNetIncome = 0m;
            var maxNetIncome = 0m;
            if (netValues.Count > 0)
            {
                avgNetIncome = decimal.Round(netValues.Average(), 2);
                minNetIncome = decimal.Round(netValues.Min(), 2);
                maxNetIncome = decimal.Round(netValues.Max(), 2);
            }

            return new M9LandlordNetBenchmarkReportDto
            {
                FromDate = query.From,
                ToDate = query.To,
                LandlordCount = landlordItems.Count,
                TotalRentCollected = totalRent,
                TotalExpenses = totalExp,
                TotalNetIncome = decimal.Round(totalRent - totalExp, 2),
                AvgLandlordNetIncome = avgNetIncome,
                MinLandlordNetIncome = minNetIncome,
                MaxLandlordNetIncome = maxNetIncome,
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

            var viewQuery = _context.PropertyViewings
                .AsNoTracking()
                .AsQueryable();

            if (query.From.HasValue)
            {
                viewQuery = viewQuery.Where(v => v.ViewingDate >= query.From.Value);
            }

            if (query.To.HasValue)
            {
                viewQuery = viewQuery.Where(v => v.ViewingDate <= query.To.Value);
            }

            var viewStatuses = await viewQuery.Select(v => v.Status).ToListAsync(ct);

            var appQuery = _context.RentalApplications
                .AsNoTracking()
                .AsQueryable();

            if (query.From.HasValue)
            {
                appQuery = appQuery.Where(a => a.ApplicationDate >= query.From.Value);
            }

            if (query.To.HasValue)
            {
                appQuery = appQuery.Where(a => a.ApplicationDate <= query.To.Value);
            }

            var appStatuses = await appQuery.Select(a => a.Status).ToListAsync(ct);

            var leaseQuery = _context.LeaseContracts
                .AsNoTracking()
                .AsQueryable();

            if (query.From.HasValue)
            {
                leaseQuery = leaseQuery.Where(l => l.StartDate >= query.From.Value);
            }

            if (query.To.HasValue)
            {
                leaseQuery = leaseQuery.Where(l => l.StartDate <= query.To.Value);
            }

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

            var viewingsScheduledPercent = 0m;
            if (totalViewings > 0)
            {
                viewingsScheduledPercent = 100m;
            }

            var viewingsCompletedPercent = Pct(completedViewings, totalViewings);

            var applicationsSubmittedPercent = 0m;
            if (completedViewings > 0)
            {
                applicationsSubmittedPercent = Pct(totalApps, completedViewings);
            }
            else if (totalApps > 0)
            {
                applicationsSubmittedPercent = 100m;
            }

            var applicationsApprovedPercent = Pct(approvedApps, totalApps);
            var leasesFromApprovedPercent = Pct(leases.Count, approvedApps);

            var funnel = new List<FunnelStageItemDto>
            {
                new FunnelStageItemDto { Stage = "Viewings Scheduled", Count = totalViewings, ConversionPercent = viewingsScheduledPercent },
                new FunnelStageItemDto { Stage = "Viewings Completed", Count = completedViewings, ConversionPercent = viewingsCompletedPercent },
                new FunnelStageItemDto { Stage = "Applications Submitted", Count = totalApps, ConversionPercent = applicationsSubmittedPercent },
                new FunnelStageItemDto { Stage = "Applications Approved", Count = approvedApps, ConversionPercent = applicationsApprovedPercent },
                new FunnelStageItemDto { Stage = "Lease Contracts", Count = leases.Count, ConversionPercent = leasesFromApprovedPercent }
            };

            var avgLeaseDurationDays = 0m;
            var minLeaseDurationDays = 0;
            var maxLeaseDurationDays = 0;
            if (durations.Count > 0)
            {
                avgLeaseDurationDays = decimal.Round((decimal)durations.Average(), 1);
                minLeaseDurationDays = durations.Min();
                maxLeaseDurationDays = durations.Max();
            }

            var avgSecurityDeposit = 0m;
            var minSecurityDeposit = 0m;
            var maxSecurityDeposit = 0m;
            if (deposits.Count > 0)
            {
                avgSecurityDeposit = decimal.Round(deposits.Average(), 2);
                minSecurityDeposit = decimal.Round(deposits.Min(), 2);
                maxSecurityDeposit = decimal.Round(deposits.Max(), 2);
            }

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
                AvgLeaseDurationDays = avgLeaseDurationDays,
                MinLeaseDurationDays = minLeaseDurationDays,
                MaxLeaseDurationDays = maxLeaseDurationDays,
                AvgSecurityDeposit = avgSecurityDeposit,
                MinSecurityDeposit = minSecurityDeposit,
                MaxSecurityDeposit = maxSecurityDeposit,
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
                        var rows = new List<CategorizedShareCsvRow>();
                        rows.AddRange(r.UsersByRole.Select(x => new CategorizedShareCsvRow
                        {
                            Category = "Users by Role",
                            Label = x.Label,
                            Count = x.Count,
                            SharePercent = x.SharePercent
                        }));
                        rows.AddRange(r.PropertiesByStatus.Select(x => new CategorizedShareCsvRow
                        {
                            Category = "Properties by Status",
                            Label = x.Label,
                            Count = x.Count,
                            SharePercent = x.SharePercent
                        }));
                        rows.AddRange(r.LeasesByStatus.Select(x => new CategorizedShareCsvRow
                        {
                            Category = "Leases by Status",
                            Label = x.Label,
                            Count = x.Count,
                            SharePercent = x.SharePercent
                        }));

                        var columns = new List<(string Header, Func<CategorizedShareCsvRow, object?> Selector)>
                        {
                            ("Category", x => x.Category),
                            ("Label", x => x.Label),
                            ("Count", x => x.Count),
                            ("Share %", x => x.SharePercent)
                        };

                        var bytes = CsvExportHelper.BuildCsvBytes(rows, columns);
                        return (bytes, CsvExportHelper.BuildSafeFileName("m1-platform-overview"));
                    }
                case "m2":
                case "revenue-collection":
                    {
                        var r = await GetRevenueCollectionAsync(query, ct);
                        var columns = new List<(string Header, Func<PaymentMethodSummaryDto, object?> Selector)>
                        {
                            ("Payment Method", x => x.Method),
                            ("Payments Count", x => x.Count),
                            ("Total Collected (EGP)", x => x.TotalAmount),
                            ("Average Payment (EGP)", x => x.AverageAmount)
                        };

                        var bytes = CsvExportHelper.BuildCsvBytes(r.ByPaymentMethod, columns);
                        return (bytes, CsvExportHelper.BuildSafeFileName("m2-revenue-collection"));
                    }
                case "m3":
                case "district-pricing":
                    {
                        var r = await GetDistrictPricingAsync(ct);
                        var columns = new List<(string Header, Func<DistrictPricingItemDto, object?> Selector)>
                        {
                            ("District", x => x.District),
                            ("Properties Count", x => x.PropertyCount),
                            ("Min Rent (EGP)", x => x.MinRent),
                            ("Max Rent (EGP)", x => x.MaxRent),
                            ("Avg Rent (EGP)", x => x.AvgRent),
                            ("Avg Size (m2)", x => x.AvgSize),
                            ("Avg Price Per m2 (EGP)", x => x.AvgPricePerSqm)
                        };

                        var bytes = CsvExportHelper.BuildCsvBytes(r.Districts, columns);
                        return (bytes, CsvExportHelper.BuildSafeFileName("m3-district-pricing"));
                    }
                case "m4":
                case "district-occupancy":
                    {
                        var r = await GetDistrictOccupancyAsync(ct);
                        var columns = new List<(string Header, Func<DistrictOccupancyItemDto, object?> Selector)>
                        {
                            ("District", x => x.District),
                            ("Total Properties", x => x.TotalProperties),
                            ("Rented", x => x.RentedCount),
                            ("Available", x => x.AvailableCount),
                            ("Under Maintenance", x => x.UnderMaintenanceCount),
                            ("Pending Approval", x => x.PendingApprovalCount),
                            ("Inactive", x => x.InactiveCount),
                            ("Occupancy Rate %", x => x.OccupancyRatePercent)
                        };

                        var bytes = CsvExportHelper.BuildCsvBytes(r.Districts, columns);
                        return (bytes, CsvExportHelper.BuildSafeFileName("m4-district-occupancy"));
                    }
                case "m5":
                case "ratings-benchmark":
                    {
                        var r = await GetRatingsBenchmarkAsync(ct);
                        var rows = new List<RatingBenchmarkCsvRow>();
                        rows.AddRange(r.TopProperties.Select(x => new RatingBenchmarkCsvRow
                        {
                            BenchmarkGroup = "Top Properties",
                            EntityName = x.Name,
                            Detail = x.Subtitle ?? string.Empty,
                            AvgRating = x.AvgRating,
                            ReviewCount = x.ReviewCount
                        }));
                        rows.AddRange(r.BottomProperties.Select(x => new RatingBenchmarkCsvRow
                        {
                            BenchmarkGroup = "Bottom Properties",
                            EntityName = x.Name,
                            Detail = x.Subtitle ?? string.Empty,
                            AvgRating = x.AvgRating,
                            ReviewCount = x.ReviewCount
                        }));
                        rows.AddRange(r.TopLandlords.Select(x => new RatingBenchmarkCsvRow
                        {
                            BenchmarkGroup = "Top Landlords",
                            EntityName = x.Name,
                            Detail = x.Subtitle ?? string.Empty,
                            AvgRating = x.AvgRating,
                            ReviewCount = x.ReviewCount
                        }));
                        rows.AddRange(r.BottomLandlords.Select(x => new RatingBenchmarkCsvRow
                        {
                            BenchmarkGroup = "Bottom Landlords",
                            EntityName = x.Name,
                            Detail = x.Subtitle ?? string.Empty,
                            AvgRating = x.AvgRating,
                            ReviewCount = x.ReviewCount
                        }));
                        rows.AddRange(r.TopTenants.Select(x => new RatingBenchmarkCsvRow
                        {
                            BenchmarkGroup = "Top Tenants",
                            EntityName = x.Name,
                            Detail = x.Subtitle ?? string.Empty,
                            AvgRating = x.AvgRating,
                            ReviewCount = x.ReviewCount
                        }));
                        rows.AddRange(r.BottomTenants.Select(x => new RatingBenchmarkCsvRow
                        {
                            BenchmarkGroup = "Bottom Tenants",
                            EntityName = x.Name,
                            Detail = x.Subtitle ?? string.Empty,
                            AvgRating = x.AvgRating,
                            ReviewCount = x.ReviewCount
                        }));

                        var columns = new List<(string Header, Func<RatingBenchmarkCsvRow, object?> Selector)>
                        {
                            ("Benchmark Group", x => x.BenchmarkGroup),
                            ("Entity Name", x => x.EntityName),
                            ("Detail", x => x.Detail),
                            ("Average Rating", x => x.AvgRating),
                            ("Review Count", x => x.ReviewCount)
                        };

                        var bytes = CsvExportHelper.BuildCsvBytes(rows, columns);
                        return (bytes, CsvExportHelper.BuildSafeFileName("m5-ratings-benchmark"));
                    }
                case "m6":
                case "maintenance-kpis":
                    {
                        var r = await GetMaintenanceKpisAsync(query, ct);
                        var columns = new List<(string Header, Func<DistrictMaintenanceKpiItemDto, object?> Selector)>
                        {
                            ("District", x => x.District),
                            ("Total Requests", x => x.RequestCount),
                            ("Resolved/Closed", x => x.ResolvedCount),
                            ("Total Actual Cost (EGP)", x => x.TotalCost),
                            ("Avg Actual Cost (EGP)", x => x.AvgCost)
                        };

                        var bytes = CsvExportHelper.BuildCsvBytes(r.ByDistrict, columns);
                        return (bytes, CsvExportHelper.BuildSafeFileName("m6-maintenance-kpis"));
                    }
                case "m7":
                case "marketplace-kpis":
                    {
                        var r = await GetMarketplaceKpisAsync(query, ct);
                        var columns = new List<(string Header, Func<MarketplaceCategoryKpiItemDto, object?> Selector)>
                        {
                            ("Service Category", x => x.Category),
                            ("Order Line Items", x => x.LineItemsCount),
                            ("Total Quantity", x => x.TotalQuantity),
                            ("Total Spend (EGP)", x => x.TotalSpend),
                            ("Avg Unit Price (EGP)", x => x.AvgUnitPrice),
                            ("Spend Share %", x => x.SharePercent)
                        };

                        var bytes = CsvExportHelper.BuildCsvBytes(r.Categories, columns);
                        return (bytes, CsvExportHelper.BuildSafeFileName("m7-marketplace-kpis"));
                    }
                case "m8":
                case "governance-kpis":
                    {
                        var r = await GetGovernanceKpisAsync(query, ct);
                        var rows = new List<CategorizedShareCsvRow>();
                        rows.AddRange(r.ComplaintsByStatus.Select(x => new CategorizedShareCsvRow
                        {
                            Category = "Complaints by Status",
                            Label = x.Label,
                            Count = x.Count,
                            SharePercent = x.SharePercent
                        }));
                        rows.AddRange(r.ComplaintsByRole.Select(x => new CategorizedShareCsvRow
                        {
                            Category = "Complaints by Filed Role",
                            Label = x.Label,
                            Count = x.Count,
                            SharePercent = x.SharePercent
                        }));
                        rows.AddRange(r.PenaltiesBySource.Select(x => new CategorizedShareCsvRow
                        {
                            Category = "Financial Penalties by Source",
                            Label = x.Label,
                            Count = x.Count,
                            SharePercent = x.SharePercent
                        }));

                        var columns = new List<(string Header, Func<CategorizedShareCsvRow, object?> Selector)>
                        {
                            ("Dimension", x => x.Category),
                            ("Label", x => x.Label),
                            ("Count", x => x.Count),
                            ("Share %", x => x.SharePercent)
                        };

                        var bytes = CsvExportHelper.BuildCsvBytes(rows, columns);
                        return (bytes, CsvExportHelper.BuildSafeFileName("m8-governance-kpis"));
                    }
                case "m9":
                case "landlord-net-benchmark":
                    {
                        var r = await GetLandlordNetBenchmarkAsync(query, ct);
                        var columns = new List<(string Header, Func<LandlordNetBenchmarkItemDto, object?> Selector)>
                        {
                            ("Landlord Name", x => x.LandlordName),
                            ("Properties Count", x => x.PropertyCount),
                            ("Rent Collected (EGP)", x => x.RentCollected),
                            ("Total Expenses (EGP)", x => x.TotalExpenses),
                            ("Net Income (EGP)", x => x.NetIncome)
                        };

                        var bytes = CsvExportHelper.BuildCsvBytes(r.Landlords, columns);
                        return (bytes, CsvExportHelper.BuildSafeFileName("m9-landlord-net-benchmark"));
                    }
                case "m10":
                case "leasing-funnel":
                    {
                        var r = await GetLeasingFunnelAsync(query, ct);
                        var columns = new List<(string Header, Func<FunnelStageItemDto, object?> Selector)>
                        {
                            ("Funnel Stage", x => x.Stage),
                            ("Count", x => x.Count),
                            ("Step Conversion %", x => x.ConversionPercent)
                        };

                        var bytes = CsvExportHelper.BuildCsvBytes(r.FunnelStages, columns);
                        return (bytes, CsvExportHelper.BuildSafeFileName("m10-leasing-funnel"));
                    }
                default:
                    throw new NotFoundException($"Unknown managerial report key '{reportKey}'.");
            }
        }
    }
}

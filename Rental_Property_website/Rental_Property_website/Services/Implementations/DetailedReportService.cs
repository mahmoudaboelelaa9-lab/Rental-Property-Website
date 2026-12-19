using System.Data;
using Microsoft.Data.SqlClient;
using Microsoft.EntityFrameworkCore;
using Rental_Property_website.Data;
using Rental_Property_website.DTOs.Common;
using Rental_Property_website.DTOs.Expenses;
using Rental_Property_website.DTOs.Reports;
using Rental_Property_website.Exceptions;
using Rental_Property_website.Services.Interfaces;

namespace Rental_Property_website.Services.Implementations
{
    public class DetailedReportService : IDetailedReportService
    {
        private readonly AppDbContext _context;
        private readonly ILogger<DetailedReportService> _logger;

        public DetailedReportService(
            AppDbContext context,
            ILogger<DetailedReportService> logger)
        {
            _context = context;
            _logger = logger;
        }

        private sealed class NormalizedDistrictInvoiceRow
        {
            public string District { get; init; } = string.Empty;
            public string Status { get; init; } = string.Empty;
            public string Type { get; init; } = string.Empty;
            public decimal AmountToPay { get; init; }
            public decimal PaidAmount { get; init; }
            public decimal BalanceDue { get; init; }
        }

        private sealed class LandlordPropertyStatementData
        {
            public D2PortfolioSummaryDto Summary { get; init; } = new D2PortfolioSummaryDto();
            public List<LandlordReportPropertyOptionDto> Properties { get; init; } = new List<LandlordReportPropertyOptionDto>();
            public List<D2PropertyStatementRowDto> Rows { get; init; } = new List<D2PropertyStatementRowDto>();
        }

        private sealed record StatementBucketKey(int PropertyId, string Address, string District, string YearMonth);

        private static bool IsAsc(string? sortDir)
        {
            return string.Equals(sortDir?.Trim(), "asc", StringComparison.OrdinalIgnoreCase);
        }

        private static D2PropertyStatementRowDto GetOrCreateStatementBucket(
            Dictionary<StatementBucketKey, D2PropertyStatementRowDto> bucket,
            int propId,
            string addr,
            string dist,
            DateOnly date)
        {
            var ym = $"{date.Year:D4}-{date.Month:D2}";
            var key = new StatementBucketKey(propId, addr, dist, ym);
            if (!bucket.TryGetValue(key, out var row))
            {
                row = new D2PropertyStatementRowDto
                {
                    PropertyId = propId,
                    PropertyAddress = addr,
                    District = dist,
                    YearMonth = ym
                };
                bucket[key] = row;
            }

            return row;
        }

        // D1: District Invoices Breakdown (Admin-only)
        private async Task<List<D1DistrictInvoiceRowDto>> QueryDistrictInvoiceRowsAsync(
            DistrictInvoicesReportQuery query,
            CancellationToken ct)
        {
            var todayUtc = DateOnly.FromDateTime(DateTime.UtcNow);
            var invQuery = _context.Invoices
                .AsNoTracking()
                .AsQueryable();

            if (!string.IsNullOrWhiteSpace(query.District))
            {
                var normalizedDistrict = query.District.Trim().ToLower();
                invQuery = invQuery.Where(i => i.Lease.Application.Property.District.ToLower().Contains(normalizedDistrict));
            }

            if (!string.IsNullOrWhiteSpace(query.Status))
            {
                var st = TenantInvoiceService.NormalizeStatus(query.Status);
                switch (st)
                {
                    case "Overdue":
                        invQuery = invQuery.Where(i =>
                            i.Status == "Overdue"
                            || ((i.Status == "Unpaid" || i.Status == "Partially Paid") && i.DueDate < todayUtc));
                        break;
                    case "Unpaid":
                        invQuery = invQuery.Where(i => i.Status == "Unpaid" && i.DueDate >= todayUtc);
                        break;
                    case "Partially Paid":
                        invQuery = invQuery.Where(i => i.Status == "Partially Paid" && i.DueDate >= todayUtc);
                        break;
                    default:
                        invQuery = invQuery.Where(i => i.Status == st);
                        break;
                }
            }

            if (!string.IsNullOrWhiteSpace(query.Type))
            {
                var tp = TenantInvoiceService.NormalizeType(query.Type);
                invQuery = invQuery.Where(i => i.Type == tp);
            }

            if (query.From.HasValue)
            {
                invQuery = invQuery.Where(i => i.IssueDate >= query.From.Value);
            }

            if (query.To.HasValue)
            {
                invQuery = invQuery.Where(i => i.IssueDate <= query.To.Value);
            }

            var raw = await invQuery
                .Select(i => new
                {
                    District = i.Lease.Application.Property.District,
                    i.Status,
                    i.DueDate,
                    i.Type,
                    i.AmountToPay,
                    PaidAmount = i.RentPayments
                        .Where(p => p.Status == "Completed")
                        .Sum(p => (decimal?)p.AmountPaid) ?? 0m
                })
                .ToListAsync(ct);

            var normalized = new List<NormalizedDistrictInvoiceRow>();
            foreach (var x in raw)
            {
                var effectiveStatus = x.Status;
                if ((x.Status == "Unpaid" || x.Status == "Partially Paid")
                    && x.DueDate < todayUtc
                    && x.AmountToPay > x.PaidAmount)
                {
                    effectiveStatus = "Overdue";
                }

                var balanceDue = 0m;
                if (effectiveStatus != "Cancelled")
                {
                    balanceDue = Math.Max(0m, x.AmountToPay - x.PaidAmount);
                }

                normalized.Add(new NormalizedDistrictInvoiceRow
                {
                    District = x.District,
                    Status = effectiveStatus,
                    Type = x.Type,
                    AmountToPay = x.AmountToPay,
                    PaidAmount = x.PaidAmount,
                    BalanceDue = balanceDue
                });
            }

            var grouped = normalized
                .GroupBy(x => new { x.District, x.Status, x.Type })
                .Select(g => new D1DistrictInvoiceRowDto
                {
                    District = g.Key.District,
                    Status = g.Key.Status,
                    Type = g.Key.Type,
                    InvoiceCount = g.Count(),
                    BilledTotal = decimal.Round(g.Sum(x => x.AmountToPay), 2),
                    PaidTotal = decimal.Round(g.Sum(x => x.PaidAmount), 2),
                    BalanceDue = decimal.Round(g.Sum(x => x.BalanceDue), 2)
                });

            var asc = IsAsc(query.SortDir);
            var sortKey = query.SortBy?.Trim().ToLowerInvariant();
            IOrderedEnumerable<D1DistrictInvoiceRowDto> ordered;

            switch (sortKey)
            {
                case "district":
                    if (asc)
                    {
                        ordered = grouped.OrderBy(r => r.District).ThenBy(r => r.Status);
                    }
                    else
                    {
                        ordered = grouped.OrderByDescending(r => r.District).ThenBy(r => r.Status);
                    }
                    break;
                case "status":
                    if (asc)
                    {
                        ordered = grouped.OrderBy(r => r.Status).ThenBy(r => r.District);
                    }
                    else
                    {
                        ordered = grouped.OrderByDescending(r => r.Status).ThenBy(r => r.District);
                    }
                    break;
                case "type":
                    if (asc)
                    {
                        ordered = grouped.OrderBy(r => r.Type).ThenBy(r => r.District);
                    }
                    else
                    {
                        ordered = grouped.OrderByDescending(r => r.Type).ThenBy(r => r.District);
                    }
                    break;
                case "count":
                case "invoicecount":
                    if (asc)
                    {
                        ordered = grouped.OrderBy(r => r.InvoiceCount);
                    }
                    else
                    {
                        ordered = grouped.OrderByDescending(r => r.InvoiceCount);
                    }
                    break;
                case "paidtotal":
                    if (asc)
                    {
                        ordered = grouped.OrderBy(r => r.PaidTotal);
                    }
                    else
                    {
                        ordered = grouped.OrderByDescending(r => r.PaidTotal);
                    }
                    break;
                case "balancedue":
                    if (asc)
                    {
                        ordered = grouped.OrderBy(r => r.BalanceDue);
                    }
                    else
                    {
                        ordered = grouped.OrderByDescending(r => r.BalanceDue);
                    }
                    break;
                default:
                    if (asc)
                    {
                        ordered = grouped.OrderBy(r => r.BilledTotal).ThenBy(r => r.District);
                    }
                    else
                    {
                        ordered = grouped.OrderByDescending(r => r.BilledTotal).ThenBy(r => r.District);
                    }
                    break;
            }

            return ordered.ToList();
        }

        public async Task<D1DistrictInvoicesReportDto> GetDistrictInvoicesAsync(
            DistrictInvoicesReportQuery query,
            CancellationToken ct = default)
        {
            var rows = await QueryDistrictInvoiceRowsAsync(query, ct);

            var summary = new D1DistrictInvoiceSummaryDto
            {
                TotalInvoices = rows.Sum(r => r.InvoiceCount),
                TotalBilled = decimal.Round(rows.Sum(r => r.BilledTotal), 2),
                TotalPaid = decimal.Round(rows.Sum(r => r.PaidTotal), 2),
                TotalBalanceDue = decimal.Round(rows.Sum(r => r.BalanceDue), 2)
            };

            var districtChart = rows
                .GroupBy(r => r.District)
                .Select(g => new DistrictBillingChartItemDto
                {
                    District = g.Key,
                    BilledTotal = decimal.Round(g.Sum(x => x.BilledTotal), 2),
                    PaidTotal = decimal.Round(g.Sum(x => x.PaidTotal), 2),
                    BalanceDue = decimal.Round(g.Sum(x => x.BalanceDue), 2)
                })
                .OrderByDescending(c => c.BilledTotal)
                .ToList();

            var pageRows = rows.Skip(query.Skip).Take(query.PageSize).ToList();

            return new D1DistrictInvoicesReportDto
            {
                Summary = summary,
                DistrictChartSeries = districtChart,
                Data = PagedResult<D1DistrictInvoiceRowDto>.Create(pageRows, rows.Count, query.PageNumber, query.PageSize)
            };
        }

        public async Task<(byte[] Bytes, string FileName)> ExportDistrictInvoicesCsvAsync(
            DistrictInvoicesReportQuery query,
            CancellationToken ct = default)
        {
            var rows = await QueryDistrictInvoiceRowsAsync(query, ct);
            _logger.LogInformation("Admin exporting D1 District Invoices report ({Count} rows).", rows.Count);

            var columns = new List<(string Header, Func<D1DistrictInvoiceRowDto, object?> Selector)>
            {
                ("District", r => r.District),
                ("Invoice Status", r => r.Status),
                ("Invoice Type", r => r.Type),
                ("Invoices Count", r => r.InvoiceCount),
                ("Billed Total (EGP)", r => r.BilledTotal),
                ("Paid Total (EGP)", r => r.PaidTotal),
                ("Balance Due (EGP)", r => r.BalanceDue)
            };

            var bytes = CsvExportHelper.BuildCsvBytes(rows, columns);
            return (bytes, CsvExportHelper.BuildSafeFileName("d1-district-invoices"));
        }

        // D2: Landlord Property Statement (Strict Landlord IDOR Scoping + sp_Landlord_GetFinancialSummary)
        private async Task<LandlordPropertyStatementData> QueryLandlordPropertyStatementAsync(
            int landlordId,
            LandlordPropertyStatementQuery query,
            CancellationToken ct)
        {
            var isLandlord = await _context.Landlords
                .AsNoTracking()
                .AnyAsync(l => l.UserId == landlordId, ct);

            if (!isLandlord)
            {
                throw new ForbiddenException("Access denied. Property financial statements are strictly for Landlords only.");
            }

            var properties = await _context.RentalProperties
                .AsNoTracking()
                .Where(p => p.LandlordId == landlordId)
                .OrderBy(p => p.Address)
                .Select(p => new LandlordReportPropertyOptionDto
                {
                    PropertyId = p.PropertyId,
                    Address = p.Address,
                    District = p.District
                })
                .ToListAsync(ct);

            if (query.PropertyId.HasValue)
            {
                var ownerId = await _context.RentalProperties
                    .AsNoTracking()
                    .Where(p => p.PropertyId == query.PropertyId.Value)
                    .Select(p => (int?)p.LandlordId)
                    .FirstOrDefaultAsync(ct);

                if (!ownerId.HasValue)
                {
                    throw new NotFoundException("Property not found.");
                }

                if (ownerId.Value != landlordId)
                {
                    throw new ForbiddenException("Access denied. You can only view statements for your own properties.");
                }
            }

            // Top-level KPI summary: uses sp_Landlord_GetFinancialSummary for portfolio view,
            // or property-scoped EF aggregation when filtered to a single property.
            D2PortfolioSummaryDto portfolioSummary;
            if (query.PropertyId.HasValue)
            {
                portfolioSummary = await ComputePortfolioSummaryFallbackAsync(
                    landlordId,
                    query.PropertyId.Value,
                    query.From,
                    query.To,
                    ct);
            }
            else
            {
                try
                {
                    object fromValue = DBNull.Value;
                    if (query.From.HasValue)
                    {
                        fromValue = query.From.Value.ToDateTime(TimeOnly.MinValue);
                    }

                    object toValue = DBNull.Value;
                    if (query.To.HasValue)
                    {
                        toValue = query.To.Value.ToDateTime(TimeOnly.MinValue);
                    }

                    var rows = await _context.Database
                        .SqlQueryRaw<LandlordFinancialSummaryRowDto>(
                            "EXEC [dbo].[sp_Landlord_GetFinancialSummary] @Landlord_ID, @From_Date, @To_Date",
                            new SqlParameter("@Landlord_ID", SqlDbType.Int) { Value = landlordId },
                            new SqlParameter("@From_Date", SqlDbType.Date) { Value = fromValue },
                            new SqlParameter("@To_Date", SqlDbType.Date) { Value = toValue })
                        .ToListAsync(ct);

                    var sp = rows.FirstOrDefault() ?? new LandlordFinancialSummaryRowDto();
                    portfolioSummary = new D2PortfolioSummaryDto
                    {
                        TotalRentCollected = sp.TotalRentCollected,
                        TotalOverdueBalance = sp.TotalOverdueBalance,
                        TotalExpenses = sp.TotalExpenses,
                        NetIncome = sp.NetIncome
                    };
                }
                catch (SqlException ex) when (ex.Number == 2812)
                {
                    _logger.LogWarning(
                        "Stored procedure dbo.sp_Landlord_GetFinancialSummary not found (SQL {SqlNumber}); computing D2 portfolio summary via EF Core.",
                        ex.Number);
                    portfolioSummary = await ComputePortfolioSummaryFallbackAsync(
                        landlordId,
                        null,
                        query.From,
                        query.To,
                        ct);
                }
            }

            // Completed Rent Payments scoped strictly to landlordId
            var payQuery = _context.RentPayments
                .AsNoTracking()
                .Where(p => p.Status == "Completed" && p.Invoice.Lease.Application.Property.LandlordId == landlordId);

            if (query.PropertyId.HasValue)
            {
                payQuery = payQuery.Where(p => p.Invoice.Lease.Application.PropertyId == query.PropertyId.Value);
            }

            if (query.From.HasValue)
            {
                payQuery = payQuery.Where(p => p.PaymentDate >= query.From.Value);
            }

            if (query.To.HasValue)
            {
                payQuery = payQuery.Where(p => p.PaymentDate <= query.To.Value);
            }

            var rentEntries = await payQuery
                .Select(p => new
                {
                    PropertyId = p.Invoice.Lease.Application.PropertyId,
                    PropertyAddress = p.Invoice.Lease.Application.Property.Address,
                    District = p.Invoice.Lease.Application.Property.District,
                    p.PaymentDate,
                    p.AmountPaid
                })
                .ToListAsync(ct);

            // Landlord-only Expenses scoped strictly to landlordId
            var expQuery = _context.Expenses
                .AsNoTracking()
                .Where(e => e.LandlordId == landlordId);

            if (query.From.HasValue)
            {
                expQuery = expQuery.Where(e => e.ExpenseDate >= query.From.Value);
            }

            if (query.To.HasValue)
            {
                expQuery = expQuery.Where(e => e.ExpenseDate <= query.To.Value);
            }

            var expEntries = await expQuery
                .Select(e => new
                {
                    e.ExpenseDate,
                    e.Category,
                    e.Amount,
                    DirectPropertyId = e.MaintenanceReq != null && e.MaintenanceReq.Lease != null
                        ? (int?)e.MaintenanceReq.Lease.Application.PropertyId
                        : (e.Order != null && e.Order.MaintenanceReq != null && e.Order.MaintenanceReq.Lease != null
                            ? (int?)e.Order.MaintenanceReq.Lease.Application.PropertyId
                            : null),
                    DirectPropertyAddress = e.MaintenanceReq != null && e.MaintenanceReq.Lease != null
                        ? e.MaintenanceReq.Lease.Application.Property.Address
                        : (e.Order != null && e.Order.MaintenanceReq != null && e.Order.MaintenanceReq.Lease != null
                            ? e.Order.MaintenanceReq.Lease.Application.Property.Address
                            : null),
                    DirectDistrict = e.MaintenanceReq != null && e.MaintenanceReq.Lease != null
                        ? e.MaintenanceReq.Lease.Application.Property.District
                        : (e.Order != null && e.Order.MaintenanceReq != null && e.Order.MaintenanceReq.Lease != null
                            ? e.Order.MaintenanceReq.Lease.Application.Property.District
                            : null)
                })
                .ToListAsync(ct);

            if (query.PropertyId.HasValue)
            {
                expEntries = expEntries
                    .Where(e => e.DirectPropertyId == query.PropertyId.Value)
                    .ToList();
            }

            var bucket = new Dictionary<StatementBucketKey, D2PropertyStatementRowDto>();

            foreach (var r in rentEntries)
            {
                var row = GetOrCreateStatementBucket(bucket, r.PropertyId, r.PropertyAddress, r.District, r.PaymentDate);
                row.RentCollected += r.AmountPaid;
            }

            foreach (var e in expEntries)
            {
                var propId = e.DirectPropertyId ?? 0;
                var propAddr = e.DirectPropertyAddress ?? "Portfolio / General Expenses";
                var dist = e.DirectDistrict ?? "All";
                var row = GetOrCreateStatementBucket(bucket, propId, propAddr, dist, e.ExpenseDate);

                switch (e.Category)
                {
                    case "Maintenance":
                        row.MaintenanceExpenses += e.Amount;
                        break;
                    case "Service Order":
                        row.ServiceOrderExpenses += e.Amount;
                        break;
                    case "Penalty":
                        row.PenaltyExpenses += e.Amount;
                        break;
                    default:
                        row.OtherExpenses += e.Amount;
                        break;
                }
            }

            var computed = new List<D2PropertyStatementRowDto>();
            foreach (var r in bucket.Values)
            {
                r.RentCollected = decimal.Round(r.RentCollected, 2);
                r.MaintenanceExpenses = decimal.Round(r.MaintenanceExpenses, 2);
                r.ServiceOrderExpenses = decimal.Round(r.ServiceOrderExpenses, 2);
                r.PenaltyExpenses = decimal.Round(r.PenaltyExpenses, 2);
                r.OtherExpenses = decimal.Round(r.OtherExpenses, 2);
                r.TotalExpenses = decimal.Round(
                    r.MaintenanceExpenses + r.ServiceOrderExpenses + r.PenaltyExpenses + r.OtherExpenses,
                    2);
                r.NetCashFlow = decimal.Round(r.RentCollected - r.TotalExpenses, 2);
                computed.Add(r);
            }

            var asc = IsAsc(query.SortDir);
            var sortKey = query.SortBy?.Trim().ToLowerInvariant();
            IOrderedEnumerable<D2PropertyStatementRowDto> ordered;

            switch (sortKey)
            {
                case "property":
                case "propertyaddress":
                    if (asc)
                    {
                        ordered = computed.OrderBy(r => r.PropertyAddress).ThenByDescending(r => r.YearMonth);
                    }
                    else
                    {
                        ordered = computed.OrderByDescending(r => r.PropertyAddress).ThenByDescending(r => r.YearMonth);
                    }
                    break;
                case "rentcollected":
                    if (asc)
                    {
                        ordered = computed.OrderBy(r => r.RentCollected);
                    }
                    else
                    {
                        ordered = computed.OrderByDescending(r => r.RentCollected);
                    }
                    break;
                case "totalexpenses":
                    if (asc)
                    {
                        ordered = computed.OrderBy(r => r.TotalExpenses);
                    }
                    else
                    {
                        ordered = computed.OrderByDescending(r => r.TotalExpenses);
                    }
                    break;
                case "netcashflow":
                    if (asc)
                    {
                        ordered = computed.OrderBy(r => r.NetCashFlow);
                    }
                    else
                    {
                        ordered = computed.OrderByDescending(r => r.NetCashFlow);
                    }
                    break;
                default:
                    if (asc)
                    {
                        ordered = computed.OrderBy(r => r.YearMonth).ThenBy(r => r.PropertyAddress);
                    }
                    else
                    {
                        ordered = computed.OrderByDescending(r => r.YearMonth).ThenBy(r => r.PropertyAddress);
                    }
                    break;
            }

            return new LandlordPropertyStatementData
            {
                Summary = portfolioSummary,
                Properties = properties,
                Rows = ordered.ToList()
            };
        }

        private async Task<D2PortfolioSummaryDto> ComputePortfolioSummaryFallbackAsync(
            int landlordId,
            int? propertyId,
            DateOnly? from,
            DateOnly? to,
            CancellationToken ct)
        {
            var payQuery = _context.RentPayments
                .AsNoTracking()
                .Where(p => p.Status == "Completed" && p.Invoice.Lease.Application.Property.LandlordId == landlordId);

            if (propertyId.HasValue)
            {
                payQuery = payQuery.Where(p => p.Invoice.Lease.Application.PropertyId == propertyId.Value);
            }

            if (from.HasValue)
            {
                payQuery = payQuery.Where(p => p.PaymentDate >= from.Value);
            }

            if (to.HasValue)
            {
                payQuery = payQuery.Where(p => p.PaymentDate <= to.Value);
            }

            var rentCollected = await payQuery.SumAsync(p => (decimal?)p.AmountPaid, ct) ?? 0m;

            var expQuery = _context.Expenses
                .AsNoTracking()
                .Where(e => e.LandlordId == landlordId);

            if (propertyId.HasValue)
            {
                var pid = propertyId.Value;
                expQuery = expQuery.Where(e =>
                    (e.MaintenanceReq != null && e.MaintenanceReq.Lease != null && e.MaintenanceReq.Lease.Application.PropertyId == pid)
                    || (e.Order != null && e.Order.MaintenanceReq != null && e.Order.MaintenanceReq.Lease != null && e.Order.MaintenanceReq.Lease.Application.PropertyId == pid));
            }

            if (from.HasValue)
            {
                expQuery = expQuery.Where(e => e.ExpenseDate >= from.Value);
            }

            if (to.HasValue)
            {
                expQuery = expQuery.Where(e => e.ExpenseDate <= to.Value);
            }

            var totalExp = await expQuery.SumAsync(e => (decimal?)e.Amount, ct) ?? 0m;

            var todayUtc = DateOnly.FromDateTime(DateTime.UtcNow);
            var overdueQuery = _context.Invoices
                .AsNoTracking()
                .Where(i =>
                    i.Lease.Application.Property.LandlordId == landlordId
                    && (i.Status == "Overdue" || ((i.Status == "Unpaid" || i.Status == "Partially Paid") && i.DueDate < todayUtc)));

            if (propertyId.HasValue)
            {
                overdueQuery = overdueQuery.Where(i => i.Lease.Application.PropertyId == propertyId.Value);
            }

            if (from.HasValue)
            {
                overdueQuery = overdueQuery.Where(i => i.DueDate >= from.Value);
            }

            if (to.HasValue)
            {
                overdueQuery = overdueQuery.Where(i => i.DueDate <= to.Value);
            }

            var overdueRows = await overdueQuery
                .Select(i => new
                {
                    i.AmountToPay,
                    Paid = i.RentPayments.Where(p => p.Status == "Completed").Sum(p => (decimal?)p.AmountPaid) ?? 0m
                })
                .ToListAsync(ct);

            var overdue = overdueRows.Sum(i => Math.Max(0m, i.AmountToPay - i.Paid));

            return new D2PortfolioSummaryDto
            {
                TotalRentCollected = decimal.Round(rentCollected, 2),
                TotalOverdueBalance = decimal.Round(overdue, 2),
                TotalExpenses = decimal.Round(totalExp, 2),
                NetIncome = decimal.Round(rentCollected - totalExp, 2)
            };
        }

        public async Task<D2PropertyStatementReportDto> GetLandlordPropertyStatementAsync(
            int landlordId,
            LandlordPropertyStatementQuery query,
            CancellationToken ct = default)
        {
            var data = await QueryLandlordPropertyStatementAsync(landlordId, query, ct);

            var monthlyChart = data.Rows
                .GroupBy(r => r.YearMonth)
                .OrderBy(g => g.Key)
                .Select(g => new D2MonthlyCashFlowChartItemDto
                {
                    YearMonth = g.Key,
                    RentCollected = decimal.Round(g.Sum(x => x.RentCollected), 2),
                    TotalExpenses = decimal.Round(g.Sum(x => x.TotalExpenses), 2),
                    NetCashFlow = decimal.Round(g.Sum(x => x.NetCashFlow), 2)
                })
                .ToList();

            var pageRows = data.Rows.Skip(query.Skip).Take(query.PageSize).ToList();

            return new D2PropertyStatementReportDto
            {
                PortfolioSummary = data.Summary,
                Properties = data.Properties,
                MonthlyChartSeries = monthlyChart,
                Data = PagedResult<D2PropertyStatementRowDto>.Create(pageRows, data.Rows.Count, query.PageNumber, query.PageSize)
            };
        }

        public async Task<(byte[] Bytes, string FileName)> ExportLandlordPropertyStatementCsvAsync(
            int landlordId,
            LandlordPropertyStatementQuery query,
            CancellationToken ct = default)
        {
            var data = await QueryLandlordPropertyStatementAsync(landlordId, query, ct);
            _logger.LogInformation("Landlord {LandlordId} exporting D2 Property Statement ({Count} rows).", landlordId, data.Rows.Count);

            var columns = new List<(string Header, Func<D2PropertyStatementRowDto, object?> Selector)>
            {
                ("Property Address", r => r.PropertyAddress),
                ("District", r => r.District),
                ("Year-Month", r => r.YearMonth),
                ("Rent Collected (EGP)", r => r.RentCollected),
                ("Maintenance Expenses (EGP)", r => r.MaintenanceExpenses),
                ("Service Order Expenses (EGP)", r => r.ServiceOrderExpenses),
                ("Penalty Expenses (EGP)", r => r.PenaltyExpenses),
                ("Other Expenses (EGP)", r => r.OtherExpenses),
                ("Total Expenses (EGP)", r => r.TotalExpenses),
                ("Net Cash Flow (EGP)", r => r.NetCashFlow)
            };

            var bytes = CsvExportHelper.BuildCsvBytes(data.Rows, columns);
            return (bytes, CsvExportHelper.BuildSafeFileName("d2-landlord-property-statement"));
        }

        // D3: Maintenance Cost & SLA Audit (Landlord scoped to own properties; Admin platform-wide)
        private async Task<List<D3MaintenanceAuditRowDto>> QueryMaintenanceAuditRowsAsync(
            int callerUserId,
            string callerRole,
            MaintenanceAuditReportQuery query,
            CancellationToken ct)
        {
            var isLandlord = string.Equals(callerRole, "Landlord", StringComparison.OrdinalIgnoreCase);
            var isAdmin = string.Equals(callerRole, "Admin", StringComparison.OrdinalIgnoreCase);
            if (!isLandlord && !isAdmin)
            {
                throw new ForbiddenException("Access denied.");
            }

            if (isLandlord && query.PropertyId.HasValue)
            {
                var ownerId = await _context.RentalProperties
                    .AsNoTracking()
                    .Where(p => p.PropertyId == query.PropertyId.Value)
                    .Select(p => (int?)p.LandlordId)
                    .FirstOrDefaultAsync(ct);

                if (!ownerId.HasValue)
                {
                    throw new NotFoundException("Property not found.");
                }

                if (ownerId.Value != callerUserId)
                {
                    throw new ForbiddenException("Access denied. You can only audit maintenance requests on your own properties.");
                }
            }

            var reqQuery = _context.MaintenanceRequests
                .AsNoTracking()
                .AsQueryable();

            if (isLandlord)
            {
                reqQuery = reqQuery.Where(m => m.Lease != null && m.Lease.Application.Property.LandlordId == callerUserId);
            }

            if (query.PropertyId.HasValue)
            {
                reqQuery = reqQuery.Where(m => m.Lease != null && m.Lease.Application.PropertyId == query.PropertyId.Value);
            }

            if (!string.IsNullOrWhiteSpace(query.District))
            {
                var normalizedDistrict = query.District.Trim().ToLower();
                reqQuery = reqQuery.Where(m => m.Lease != null && m.Lease.Application.Property.District.ToLower().Contains(normalizedDistrict));
            }

            if (!string.IsNullOrWhiteSpace(query.Status))
            {
                var st = query.Status.Trim();
                reqQuery = reqQuery.Where(m => m.Status == st);
            }

            if (query.From.HasValue)
            {
                reqQuery = reqQuery.Where(m => m.RequestDate >= query.From.Value);
            }

            if (query.To.HasValue)
            {
                reqQuery = reqQuery.Where(m => m.RequestDate <= query.To.Value);
            }

            var tokens = SearchQueryHelper.Tokenize(query.Search);
            foreach (var rawToken in tokens)
            {
                var token = rawToken;
                reqQuery = reqQuery.Where(m =>
                    m.Description.ToLower().Contains(token)
                    || (m.ResolutionMethod != null && m.ResolutionMethod.ToLower().Contains(token))
                    || (m.Tenant.User.Fname + " " + m.Tenant.User.Lname).ToLower().Contains(token)
                    || (m.Lease != null && (
                        m.Lease.Application.Property.Address.ToLower().Contains(token)
                        || m.Lease.Application.Property.District.ToLower().Contains(token)
                        || (m.Lease.Application.Property.Landlord.User.Fname + " " + m.Lease.Application.Property.Landlord.User.Lname).ToLower().Contains(token))));
            }

            var projected = await reqQuery
                .Select(m => new
                {
                    m.ReqId,
                    PropertyId = m.Lease != null ? m.Lease.Application.PropertyId : 0,
                    PropertyAddress = m.Lease != null ? m.Lease.Application.Property.Address : "Unlinked Property",
                    District = m.Lease != null ? m.Lease.Application.Property.District : "—",
                    LandlordName = m.Lease != null
                        ? m.Lease.Application.Property.Landlord.User.Fname + " " + m.Lease.Application.Property.Landlord.User.Lname
                        : "—",
                    TenantName = m.Tenant.User.Fname + " " + m.Tenant.User.Lname,
                    m.Description,
                    m.Status,
                    m.RequestDate,
                    m.ResolvedDate,
                    m.ResolutionMethod,
                    m.EstimatedCost,
                    m.ActualCost
                })
                .ToListAsync(ct);

            var reqIds = projected.Select(x => x.ReqId).ToList();
            var expenseLookup = new Dictionary<int, decimal>();

            if (reqIds.Count > 0)
            {
                var expRows = await _context.Expenses
                    .AsNoTracking()
                    .Where(e =>
                        (e.MaintenanceReqId != null && reqIds.Contains(e.MaintenanceReqId.Value))
                        || (e.Order != null && e.Order.MaintenanceReqId != null && reqIds.Contains(e.Order.MaintenanceReqId.Value)))
                    .Select(e => new
                    {
                        ReqId = e.MaintenanceReqId ?? e.Order!.MaintenanceReqId!.Value,
                        e.Amount
                    })
                    .ToListAsync(ct);

                expenseLookup = expRows
                    .GroupBy(e => e.ReqId)
                    .ToDictionary(g => g.Key, g => decimal.Round(g.Sum(x => x.Amount), 2));
            }

            var rows = new List<D3MaintenanceAuditRowDto>();
            foreach (var r in projected)
            {
                int? resolutionDays = null;
                if (r.ResolvedDate.HasValue)
                {
                    resolutionDays = Math.Max(0, r.ResolvedDate.Value.DayNumber - r.RequestDate.DayNumber);
                }

                rows.Add(new D3MaintenanceAuditRowDto
                {
                    ReqId = r.ReqId,
                    PropertyId = r.PropertyId,
                    PropertyAddress = r.PropertyAddress,
                    District = r.District,
                    LandlordName = r.LandlordName,
                    TenantName = r.TenantName,
                    Description = r.Description,
                    Status = r.Status,
                    RequestDate = r.RequestDate,
                    ResolvedDate = r.ResolvedDate,
                    ResolutionDays = resolutionDays,
                    ResolutionMethod = r.ResolutionMethod,
                    EstimatedCost = r.EstimatedCost,
                    ActualCost = r.ActualCost,
                    RecordedExpense = expenseLookup.GetValueOrDefault(r.ReqId)
                });
            }

            var asc = IsAsc(query.SortDir);
            var sortKey = query.SortBy?.Trim().ToLowerInvariant();
            IOrderedEnumerable<D3MaintenanceAuditRowDto> ordered;

            switch (sortKey)
            {
                case "property":
                case "propertyaddress":
                    if (asc)
                    {
                        ordered = rows.OrderBy(r => r.PropertyAddress).ThenByDescending(r => r.RequestDate);
                    }
                    else
                    {
                        ordered = rows.OrderByDescending(r => r.PropertyAddress).ThenByDescending(r => r.RequestDate);
                    }
                    break;
                case "status":
                    if (asc)
                    {
                        ordered = rows.OrderBy(r => r.Status).ThenByDescending(r => r.RequestDate);
                    }
                    else
                    {
                        ordered = rows.OrderByDescending(r => r.Status).ThenByDescending(r => r.RequestDate);
                    }
                    break;
                case "actualcost":
                    if (asc)
                    {
                        ordered = rows.OrderBy(r => r.ActualCost ?? 0m);
                    }
                    else
                    {
                        ordered = rows.OrderByDescending(r => r.ActualCost ?? 0m);
                    }
                    break;
                case "recordedexpense":
                    if (asc)
                    {
                        ordered = rows.OrderBy(r => r.RecordedExpense);
                    }
                    else
                    {
                        ordered = rows.OrderByDescending(r => r.RecordedExpense);
                    }
                    break;
                case "resolutiondays":
                    if (asc)
                    {
                        ordered = rows.OrderBy(r => r.ResolutionDays ?? int.MaxValue);
                    }
                    else
                    {
                        ordered = rows.OrderByDescending(r => r.ResolutionDays ?? -1);
                    }
                    break;
                default:
                    if (asc)
                    {
                        ordered = rows.OrderBy(r => r.RequestDate).ThenBy(r => r.ReqId);
                    }
                    else
                    {
                        ordered = rows.OrderByDescending(r => r.RequestDate).ThenByDescending(r => r.ReqId);
                    }
                    break;
            }

            return ordered.ToList();
        }

        public async Task<D3MaintenanceAuditReportDto> GetMaintenanceAuditAsync(
            int callerUserId,
            string callerRole,
            MaintenanceAuditReportQuery query,
            CancellationToken ct = default)
        {
            var rows = await QueryMaintenanceAuditRowsAsync(callerUserId, callerRole, query, ct);

            var resDays = rows
                .Where(r => r.ResolutionDays.HasValue)
                .Select(r => r.ResolutionDays!.Value)
                .ToList();

            var avgResolutionDays = 0m;
            if (resDays.Count > 0)
            {
                avgResolutionDays = decimal.Round((decimal)resDays.Average(), 1);
            }

            var summary = new D3MaintenanceAuditSummaryDto
            {
                TotalRequests = rows.Count,
                ResolvedRequests = rows.Count(r => r.Status == "Resolved" || r.Status == "Closed"),
                TotalEstimatedCost = decimal.Round(rows.Sum(r => r.EstimatedCost ?? 0m), 2),
                TotalActualCost = decimal.Round(rows.Sum(r => r.ActualCost ?? 0m), 2),
                TotalRecordedExpense = decimal.Round(rows.Sum(r => r.RecordedExpense), 2),
                AvgResolutionDays = avgResolutionDays
            };

            var chart = rows
                .GroupBy(r => r.PropertyAddress)
                .Select(g => new D3PropertyCostChartItemDto
                {
                    PropertyAddress = g.Key,
                    RequestsCount = g.Count(),
                    TotalActualCost = decimal.Round(g.Sum(x => x.ActualCost ?? 0m), 2),
                    TotalRecordedExpense = decimal.Round(g.Sum(x => x.RecordedExpense), 2)
                })
                .OrderByDescending(c => c.TotalRecordedExpense + c.TotalActualCost)
                .Take(12)
                .ToList();

            var pageRows = rows.Skip(query.Skip).Take(query.PageSize).ToList();

            return new D3MaintenanceAuditReportDto
            {
                Summary = summary,
                PropertyCostChart = chart,
                Data = PagedResult<D3MaintenanceAuditRowDto>.Create(pageRows, rows.Count, query.PageNumber, query.PageSize)
            };
        }

        public async Task<(byte[] Bytes, string FileName)> ExportMaintenanceAuditCsvAsync(
            int callerUserId,
            string callerRole,
            MaintenanceAuditReportQuery query,
            CancellationToken ct = default)
        {
            var rows = await QueryMaintenanceAuditRowsAsync(callerUserId, callerRole, query, ct);
            _logger.LogInformation("User {UserId} ({Role}) exporting D3 Maintenance Audit ({Count} rows).", callerUserId, callerRole, rows.Count);

            var columns = new List<(string Header, Func<D3MaintenanceAuditRowDto, object?> Selector)>
            {
                ("Property Address", r => r.PropertyAddress),
                ("District", r => r.District),
                ("Landlord", r => r.LandlordName),
                ("Tenant", r => r.TenantName),
                ("Issue Description", r => r.Description),
                ("Status", r => r.Status),
                ("Request Date", r => r.RequestDate),
                ("Resolved Date", r => r.ResolvedDate),
                ("Resolution Days", r => r.ResolutionDays),
                ("Resolution Method", r => r.ResolutionMethod ?? "—"),
                ("Estimated Cost (EGP)", r => r.EstimatedCost),
                ("Actual Cost (EGP)", r => r.ActualCost),
                ("Recorded Landlord Expense (EGP)", r => r.RecordedExpense)
            };

            var bytes = CsvExportHelper.BuildCsvBytes(rows, columns);
            return (bytes, CsvExportHelper.BuildSafeFileName("d3-maintenance-audit"));
        }

        // D4: Governance & Penalties Ledger (Admin-only)
        private async Task<List<D4GovernanceLedgerRowDto>> QueryGovernanceLedgerRowsAsync(
            GovernanceLedgerReportQuery query,
            CancellationToken ct)
        {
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

            var penQuery = _context.Penalties
                .AsNoTracking()
                .AsQueryable();

            if (!string.IsNullOrWhiteSpace(query.RecipientRole))
            {
                var role = query.RecipientRole.Trim();
                if (role.Equals("Tenant", StringComparison.OrdinalIgnoreCase))
                {
                    penQuery = penQuery.Where(p => p.TenantId != null);
                }
                else if (role.Equals("Landlord", StringComparison.OrdinalIgnoreCase))
                {
                    penQuery = penQuery.Where(p => p.LandlordId != null);
                }
            }

            if (!string.IsNullOrWhiteSpace(query.PenaltyType))
            {
                var pt = query.PenaltyType.Trim();
                penQuery = penQuery.Where(p => p.Type == pt);
            }

            if (!string.IsNullOrWhiteSpace(query.Source))
            {
                var trimmedSource = query.Source.Trim();
                if (trimmedSource.Equals("Direct", StringComparison.OrdinalIgnoreCase))
                {
                    penQuery = penQuery.Where(p => p.ComplaintId == null);
                }
                else if (trimmedSource.Equals("Complaint", StringComparison.OrdinalIgnoreCase))
                {
                    penQuery = penQuery.Where(p => p.ComplaintId != null);
                }
            }

            if (fromDt.HasValue)
            {
                penQuery = penQuery.Where(p => p.IssuedAt >= fromDt.Value);
            }

            if (toExclusive.HasValue)
            {
                penQuery = penQuery.Where(p => p.IssuedAt < toExclusive.Value);
            }

            var tokens = SearchQueryHelper.Tokenize(query.Search);
            foreach (var rawToken in tokens)
            {
                var token = rawToken;
                penQuery = penQuery.Where(p =>
                    (p.Reason != null && p.Reason.ToLower().Contains(token))
                    || (p.Admin.User.Fname + " " + p.Admin.User.Lname).ToLower().Contains(token)
                    || (p.Tenant != null && (
                        (p.Tenant.User.Fname + " " + p.Tenant.User.Lname).ToLower().Contains(token)
                        || p.Tenant.User.UserName.ToLower().Contains(token)))
                    || (p.Landlord != null && (
                        (p.Landlord.User.Fname + " " + p.Landlord.User.Lname).ToLower().Contains(token)
                        || p.Landlord.User.UserName.ToLower().Contains(token)))
                    || (p.Complaint != null && p.Complaint.Lease.Application.Property.Address.ToLower().Contains(token)));
            }

            var raw = await penQuery
                .Select(p => new
                {
                    p.PenaltyId,
                    RecipientRole = p.TenantId != null ? "Tenant" : "Landlord",
                    RecipientName = p.Tenant != null
                        ? p.Tenant.User.Fname + " " + p.Tenant.User.Lname
                        : (p.Landlord != null ? p.Landlord.User.Fname + " " + p.Landlord.User.Lname : "Unknown"),
                    RecipientUserName = p.Tenant != null
                        ? p.Tenant.User.UserName
                        : (p.Landlord != null ? p.Landlord.User.UserName : string.Empty),
                    PenaltyType = p.Type,
                    Source = p.ComplaintId != null ? "Complaint" : "Direct",
                    IssuingAdminName = p.Admin.User.Fname + " " + p.Admin.User.Lname,
                    p.Reason,
                    p.Amount,
                    p.BanStartAt,
                    p.BanEndAt,
                    p.IsPermanentBan,
                    p.BanStatus,
                    p.IssuedAt,
                    PropertyAddress = p.Complaint != null
                        ? p.Complaint.Lease.Application.Property.Address
                        : (p.Invoice != null ? p.Invoice.Lease.Application.Property.Address : null)
                })
                .ToListAsync(ct);

            var nowUtc = DateTime.UtcNow;

            var rows = new List<D4GovernanceLedgerRowDto>();
            foreach (var p in raw)
            {
                var banSummary = "—";
                if (p.PenaltyType == "Ban")
                {
                    if (p.IsPermanentBan)
                    {
                        banSummary = "Permanent";
                    }
                    else
                    {
                        var endText = "Open";
                        if (p.BanEndAt.HasValue)
                        {
                            endText = p.BanEndAt.Value.ToString("yyyy-MM-dd HH:mm");
                        }

                        banSummary = $"{p.BanStartAt:yyyy-MM-dd HH:mm} → {endText}";
                    }
                }

                var effectiveBanStatus = p.BanStatus ?? "Active";
                if (effectiveBanStatus == "Active" && !p.IsPermanentBan && p.BanEndAt.HasValue && p.BanEndAt.Value <= nowUtc)
                {
                    effectiveBanStatus = "Expired";
                }

                var status = "Applied";
                if (p.PenaltyType == "Ban")
                {
                    status = effectiveBanStatus;
                }

                rows.Add(new D4GovernanceLedgerRowDto
                {
                    PenaltyId = p.PenaltyId,
                    RecipientRole = p.RecipientRole,
                    RecipientName = p.RecipientName,
                    RecipientUserName = p.RecipientUserName,
                    PenaltyType = p.PenaltyType,
                    Source = p.Source,
                    IssuingAdminName = p.IssuingAdminName,
                    Reason = p.Reason,
                    Amount = p.Amount,
                    BanPeriodSummary = banSummary,
                    Status = status,
                    IssuedAt = p.IssuedAt,
                    PropertyAddress = p.PropertyAddress
                });
            }

            var asc = IsAsc(query.SortDir);
            var sortKey = query.SortBy?.Trim().ToLowerInvariant();
            IOrderedEnumerable<D4GovernanceLedgerRowDto> ordered;

            switch (sortKey)
            {
                case "recipientrole":
                    if (asc)
                    {
                        ordered = rows.OrderBy(r => r.RecipientRole).ThenByDescending(r => r.IssuedAt);
                    }
                    else
                    {
                        ordered = rows.OrderByDescending(r => r.RecipientRole).ThenByDescending(r => r.IssuedAt);
                    }
                    break;
                case "recipientname":
                    if (asc)
                    {
                        ordered = rows.OrderBy(r => r.RecipientName).ThenByDescending(r => r.IssuedAt);
                    }
                    else
                    {
                        ordered = rows.OrderByDescending(r => r.RecipientName).ThenByDescending(r => r.IssuedAt);
                    }
                    break;
                case "penaltytype":
                    if (asc)
                    {
                        ordered = rows.OrderBy(r => r.PenaltyType).ThenByDescending(r => r.IssuedAt);
                    }
                    else
                    {
                        ordered = rows.OrderByDescending(r => r.PenaltyType).ThenByDescending(r => r.IssuedAt);
                    }
                    break;
                case "source":
                    if (asc)
                    {
                        ordered = rows.OrderBy(r => r.Source).ThenByDescending(r => r.IssuedAt);
                    }
                    else
                    {
                        ordered = rows.OrderByDescending(r => r.Source).ThenByDescending(r => r.IssuedAt);
                    }
                    break;
                case "amount":
                    if (asc)
                    {
                        ordered = rows.OrderBy(r => r.Amount).ThenByDescending(r => r.IssuedAt);
                    }
                    else
                    {
                        ordered = rows.OrderByDescending(r => r.Amount).ThenByDescending(r => r.IssuedAt);
                    }
                    break;
                default:
                    if (asc)
                    {
                        ordered = rows.OrderBy(r => r.IssuedAt).ThenBy(r => r.PenaltyId);
                    }
                    else
                    {
                        ordered = rows.OrderByDescending(r => r.IssuedAt).ThenByDescending(r => r.PenaltyId);
                    }
                    break;
            }

            return ordered.ToList();
        }

        public async Task<D4GovernanceLedgerReportDto> GetGovernanceLedgerAsync(
            GovernanceLedgerReportQuery query,
            CancellationToken ct = default)
        {
            var rows = await QueryGovernanceLedgerRowsAsync(query, ct);

            var summary = new D4GovernanceLedgerSummaryDto
            {
                TotalEntries = rows.Count,
                DirectCount = rows.Count(r => r.Source == "Direct"),
                ComplaintLinkedCount = rows.Count(r => r.Source == "Complaint"),
                TotalAdditionsAmount = decimal.Round(rows.Where(r => r.PenaltyType == "Addition").Sum(r => r.Amount), 2),
                TotalDeductionsAmount = decimal.Round(rows.Where(r => r.PenaltyType == "Deduction").Sum(r => r.Amount), 2),
                BansCount = rows.Count(r => r.PenaltyType == "Ban")
            };

            var chart = rows
                .GroupBy(r => $"{r.RecipientRole} - {r.PenaltyType}")
                .Select(g => new D4SourceBreakdownChartItemDto
                {
                    Category = g.Key,
                    DirectCount = g.Count(x => x.Source == "Direct"),
                    ComplaintCount = g.Count(x => x.Source == "Complaint"),
                    TotalAmount = decimal.Round(g.Sum(x => x.Amount), 2)
                })
                .OrderByDescending(c => c.DirectCount + c.ComplaintCount)
                .ToList();

            var pageRows = rows.Skip(query.Skip).Take(query.PageSize).ToList();

            return new D4GovernanceLedgerReportDto
            {
                Summary = summary,
                SourceBreakdownChart = chart,
                Data = PagedResult<D4GovernanceLedgerRowDto>.Create(pageRows, rows.Count, query.PageNumber, query.PageSize)
            };
        }

        public async Task<(byte[] Bytes, string FileName)> ExportGovernanceLedgerCsvAsync(
            GovernanceLedgerReportQuery query,
            CancellationToken ct = default)
        {
            var rows = await QueryGovernanceLedgerRowsAsync(query, ct);
            _logger.LogInformation("Admin exporting D4 Governance Ledger ({Count} rows).", rows.Count);

            var columns = new List<(string Header, Func<D4GovernanceLedgerRowDto, object?> Selector)>
            {
                ("Recipient Role", r => r.RecipientRole),
                ("Recipient Name", r => r.RecipientName),
                ("Username", r => r.RecipientUserName),
                ("Penalty Type", r => r.PenaltyType),
                ("Source", r => r.Source),
                ("Issuing Admin", r => r.IssuingAdminName),
                ("Property", r => r.PropertyAddress ?? "—"),
                ("Amount (EGP)", r => r.Amount),
                ("Ban Period", r => r.BanPeriodSummary),
                ("Status", r => r.Status),
                ("Reason", r => r.Reason ?? "—"),
                ("Issued At", r => r.IssuedAt)
            };

            var bytes = CsvExportHelper.BuildCsvBytes(rows, columns);
            return (bytes, CsvExportHelper.BuildSafeFileName("d4-governance-ledger"));
        }
    }
}

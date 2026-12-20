using Microsoft.EntityFrameworkCore;
using Rental_Property_website.Data;
using Rental_Property_website.DTOs.Common;
using Rental_Property_website.DTOs.Leases;
using Rental_Property_website.DTOs.Reviews;
using Rental_Property_website.DTOs.Tenants;
using Rental_Property_website.Exceptions;
using Rental_Property_website.Services.Interfaces;

namespace Rental_Property_website.Services.Implementations
{
    public class LandlordTenantDirectoryService : ILandlordTenantDirectoryService
    {
        private static readonly HashSet<string> ValidFilters = new HashSet<string>(StringComparer.OrdinalIgnoreCase)
        {
            "all", "current", "past"
        };

        private readonly AppDbContext _context;

        public LandlordTenantDirectoryService(AppDbContext context)
        {
            _context = context;
        }

        private sealed class TenantRatingSummary
        {
            public decimal AvgRating { get; init; }
            public int ReviewCount { get; init; }
        }

        public async Task<PagedResult<LandlordTenantDirectoryItemDto>> GetTenantsAsync(
            int landlordId,
            string? filter,
            string? search,
            PaginationParams pagination,
            CancellationToken ct = default)
        {
            var isLandlord = await _context.Landlords
                .AnyAsync(l => l.UserId == landlordId, ct);

            if (!isLandlord)
            {
                throw new ForbiddenException("Access denied. Only landlords can view the tenant directory.");
            }

            var normalizedFilter = "all";
            if (!string.IsNullOrWhiteSpace(filter))
            {
                normalizedFilter = filter.Trim().ToLowerInvariant();
            }

            if (!ValidFilters.Contains(normalizedFilter))
            {
                throw new BadRequestException("Invalid filter value. Allowed: all, current, past.");
            }

            await LeaseLifecycleHelper.SyncExpiredLeasesAsync(_context, ct);

            var leases = await _context.LeaseContracts
                .AsNoTracking()
                .Where(l => l.Application.Property.LandlordId == landlordId)
                .OrderByDescending(l => l.LeaseId)
                .Select(l => new
                {
                    l.LeaseId,
                    l.StartDate,
                    l.EndDate,
                    l.Status,
                    PropertyAddress = l.Application.Property.Address,
                    PropertyDistrict = l.Application.Property.District,
                    TenantId = l.Application.TenantId,
                    TenantFullName = l.Application.Tenant.User.Fname + " " + l.Application.Tenant.User.Lname,
                    TenantUserName = l.Application.Tenant.User.UserName,
                    TenantEmail = l.Application.Tenant.User.Email,
                    TenantPhone = l.Application.Tenant.User.Phone
                })
                .ToListAsync(ct);

            var tenantGroups = new List<LandlordTenantDirectoryItemDto>();
            foreach (var group in leases.GroupBy(l => l.TenantId))
            {
                var ordered = group.OrderByDescending(x => x.LeaseId).ToList();
                var latest = ordered[0];
                var activeCount = ordered.Count(x => x.Status == "Active");

                tenantGroups.Add(new LandlordTenantDirectoryItemDto
                {
                    TenantId = group.Key,
                    FullName = latest.TenantFullName,
                    UserName = latest.TenantUserName,
                    Email = latest.TenantEmail,
                    Phone = latest.TenantPhone,
                    IsCurrentTenant = activeCount > 0,
                    TotalLeases = ordered.Count,
                    ActiveLeases = activeCount,
                    LatestPropertyAddress = latest.PropertyAddress,
                    LatestPropertyDistrict = latest.PropertyDistrict,
                    LatestLeaseStartDate = latest.StartDate,
                    LatestLeaseEndDate = latest.EndDate
                });
            }

            IEnumerable<LandlordTenantDirectoryItemDto> grouped = tenantGroups;

            if (normalizedFilter == "current")
            {
                grouped = grouped.Where(t => t.IsCurrentTenant);
            }
            else if (normalizedFilter == "past")
            {
                grouped = grouped.Where(t => !t.IsCurrentTenant);
            }

            var searchTokens = SearchQueryHelper.Tokenize(search);
            if (searchTokens.Length > 0)
            {
                grouped = grouped.Where(t => searchTokens.All(token =>
                    t.FullName.Contains(token, StringComparison.OrdinalIgnoreCase)
                    || t.UserName.Contains(token, StringComparison.OrdinalIgnoreCase)
                    || t.Email.Contains(token, StringComparison.OrdinalIgnoreCase)
                    || (t.LatestPropertyAddress != null && t.LatestPropertyAddress.Contains(token, StringComparison.OrdinalIgnoreCase))
                    || (t.LatestPropertyDistrict != null && t.LatestPropertyDistrict.Contains(token, StringComparison.OrdinalIgnoreCase))));
            }

            var orderedList = grouped
                .OrderByDescending(t => t.IsCurrentTenant)
                .ThenByDescending(t => t.LatestLeaseStartDate)
                .ThenBy(t => t.FullName)
                .ToList();

            var totalCount = orderedList.Count;
            var pageItems = orderedList
                .Skip(pagination.Skip)
                .Take(pagination.PageSize)
                .ToList();

            var pageTenantIds = pageItems.Select(t => t.TenantId).ToList();
            if (pageTenantIds.Count > 0)
            {
                var ratingsMap = await _context.VwTenantRatings
                    .AsNoTracking()
                    .Where(r => pageTenantIds.Contains(r.TenantId))
                    .ToDictionaryAsync(
                        r => r.TenantId,
                        r => new TenantRatingSummary
                        {
                            AvgRating = r.AvgRating ?? 0m,
                            ReviewCount = r.ReviewCount ?? 0
                        },
                        ct);

                var myRatingsMap = await _context.TenantReviews
                    .AsNoTracking()
                    .Where(r => r.LandlordId == landlordId && pageTenantIds.Contains(r.TenantId))
                    .ToDictionaryAsync(r => r.TenantId, r => r.Rate, ct);

                foreach (var item in pageItems)
                {
                    if (ratingsMap.TryGetValue(item.TenantId, out var rating))
                    {
                        item.AvgRating = rating.AvgRating;
                        item.ReviewCount = rating.ReviewCount;
                    }

                    if (myRatingsMap.TryGetValue(item.TenantId, out var myRate))
                    {
                        item.MyRating = myRate;
                    }
                }
            }

            return PagedResult<LandlordTenantDirectoryItemDto>.Create(
                pageItems,
                totalCount,
                pagination.PageNumber,
                pagination.PageSize);
        }

        public async Task<LandlordTenantDetailDto> GetTenantDetailAsync(
            int landlordId,
            int tenantId,
            CancellationToken ct = default)
        {
            var isLandlord = await _context.Landlords
                .AnyAsync(l => l.UserId == landlordId, ct);

            if (!isLandlord)
            {
                throw new ForbiddenException("Access denied. Only landlords can inspect tenant profiles.");
            }

            await LeaseLifecycleHelper.SyncExpiredLeasesAsync(_context, ct);

            var tenant = await _context.Tenants
                .AsNoTracking()
                .Where(t => t.UserId == tenantId)
                .Select(t => new
                {
                    t.UserId,
                    FullName = t.User.Fname + " " + t.User.Lname,
                    t.User.UserName,
                    t.User.Email,
                    t.User.Phone,
                    t.User.DateOfBirth,
                    t.User.IsBanned,
                    t.User.IsPermanentBan,
                    t.User.BanEndAt
                })
                .FirstOrDefaultAsync(ct);

            if (tenant == null)
            {
                throw new NotFoundException("Tenant not found.");
            }

            var leaseRows = await _context.LeaseContracts
                .AsNoTracking()
                .Where(l =>
                    l.Application.TenantId == tenantId
                    && l.Application.Property.LandlordId == landlordId)
                .OrderByDescending(l => l.LeaseId)
                .Select(l => new LandlordTenantLeaseHistoryItemDto
                {
                    LeaseId = l.LeaseId,
                    PropertyId = l.Application.PropertyId,
                    PropertyAddress = l.Application.Property.Address,
                    District = l.Application.Property.District,
                    StartDate = l.StartDate,
                    EndDate = l.EndDate,
                    MonthlyRent = l.Application.MonthlyRent,
                    SecurityDeposit = l.SecurityDeposit,
                    Status = l.Status,
                    Occupants = l.LeaseOccupants
                        .OrderBy(o => o.OccupantNo)
                        .Select(o => new LeaseOccupantDto
                        {
                            OccupantNo = o.OccupantNo,
                            Fname = o.Fname,
                            Lname = o.Lname,
                            FullName = o.Fname + " " + o.Lname,
                            Relationship = o.Relationship,
                            DateOfBirth = o.DateOfBirth
                        })
                        .ToList()
                })
                .ToListAsync(ct);

            if (leaseRows.Count == 0)
            {
                throw new ForbiddenException("Access denied. You can only view details for tenants who have leased one of your properties.");
            }

            var leaseIds = leaseRows.Select(l => l.LeaseId).ToList();

            var invoiceRows = await _context.Invoices
                .AsNoTracking()
                .Where(i => leaseIds.Contains(i.LeaseId))
                .Select(i => new
                {
                    i.LeaseId,
                    i.Status,
                    i.DueDate,
                    i.AmountToPay,
                    PaidAmount = i.RentPayments
                        .Where(p => p.Status == "Completed")
                        .Sum(p => (decimal?)p.AmountPaid) ?? 0m
                })
                .ToListAsync(ct);

            var todayLocal = AppClock.LocalToday;
            var invoicesByLease = invoiceRows
                .GroupBy(i => i.LeaseId)
                .ToDictionary(g => g.Key, g => g.ToList());

            foreach (var lease in leaseRows)
            {
                if (invoicesByLease.TryGetValue(lease.LeaseId, out var leaseInvoices))
                {
                    lease.TotalBilled = decimal.Round(
                        leaseInvoices
                            .Where(i => i.Status != "Cancelled")
                            .Sum(i => i.AmountToPay),
                        2);

                    lease.TotalPaid = decimal.Round(
                        leaseInvoices.Sum(i => i.PaidAmount),
                        2);

                    lease.OverdueBalance = decimal.Round(
                        leaseInvoices
                            .Where(i =>
                                i.Status != "Cancelled"
                                && i.AmountToPay > i.PaidAmount
                                && (i.Status == "Overdue"
                                    || ((i.Status == "Unpaid" || i.Status == "Partially Paid") && i.DueDate < todayLocal)))
                            .Sum(i => Math.Max(0m, i.AmountToPay - i.PaidAmount)),
                        2);
                }

                foreach (var occ in lease.Occupants)
                {
                    occ.Age = LeaseService.ComputeAge(occ.DateOfBirth);
                }
            }

            var ratingRow = await _context.VwTenantRatings
                .AsNoTracking()
                .Where(r => r.TenantId == tenantId)
                .Select(r => new { AvgRating = r.AvgRating ?? 0m, ReviewCount = r.ReviewCount ?? 0 })
                .FirstOrDefaultAsync(ct);

            var reviews = await _context.TenantReviews
                .AsNoTracking()
                .Where(r => r.TenantId == tenantId)
                .OrderByDescending(r => r.CreatedAt)
                .Select(r => new TenantReviewItemDto
                {
                    LandlordId = r.LandlordId,
                    LandlordName = r.Landlord.User.Fname + " " + r.Landlord.User.Lname,
                    TenantId = r.TenantId,
                    TenantName = tenant.FullName,
                    Rate = r.Rate,
                    Comment = r.Comment,
                    CreatedAt = r.CreatedAt
                })
                .ToListAsync(ct);

            foreach (var review in reviews)
            {
                review.CreatedAt = AppClock.AsUtc(review.CreatedAt);
            }

            var myReview = reviews.FirstOrDefault(r => r.LandlordId == landlordId);

            var utcNow = DateTime.UtcNow;
            var isCurrentlyBanned = tenant.IsBanned
                && (tenant.IsPermanentBan || (tenant.BanEndAt.HasValue && AppClock.AsUtc(tenant.BanEndAt.Value) > utcNow));

            return new LandlordTenantDetailDto
            {
                TenantId = tenant.UserId,
                FullName = tenant.FullName,
                UserName = tenant.UserName,
                Email = tenant.Email,
                Phone = tenant.Phone,
                DateOfBirth = tenant.DateOfBirth,
                Age = LeaseService.ComputeAge(tenant.DateOfBirth),
                IsBanned = isCurrentlyBanned,
                IsPermanentBan = isCurrentlyBanned && tenant.IsPermanentBan,
                BanEndAt = isCurrentlyBanned && !tenant.IsPermanentBan ? AppClock.AsUtc(tenant.BanEndAt) : null,
                AvgRating = ratingRow?.AvgRating ?? 0m,
                ReviewCount = ratingRow?.ReviewCount ?? reviews.Count,
                CanRate = true,
                MyReview = myReview,
                Reviews = reviews,
                Leases = leaseRows
            };
        }
    }
}

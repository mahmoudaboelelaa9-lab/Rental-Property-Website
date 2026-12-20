using Microsoft.EntityFrameworkCore;
using Rental_Property_website.Data;
using Rental_Property_website.DTOs.Common;
using Rental_Property_website.DTOs.Reviews;
using Rental_Property_website.Exceptions;
using Rental_Property_website.Models;
using Rental_Property_website.Services.Interfaces;

namespace Rental_Property_website.Services.Implementations
{
    public class ReviewService : IReviewService
    {
        private readonly AppDbContext _context;

        public ReviewService(AppDbContext context)
        {
            _context = context;
        }

        private sealed class PropertyRatingSummary
        {
            public decimal AvgRating { get; init; }
            public int ReviewCount { get; init; }
        }

        public async Task<PropertyReviewsSummaryDto> GetPropertyReviewsAsync(
            int propertyId,
            PaginationParams pagination,
            CancellationToken ct = default)
        {
            var propertyInfo = await _context.RentalProperties
                .AsNoTracking()
                .Where(p => p.PropertyId == propertyId)
                .Select(p => new { p.PropertyId, p.Address })
                .FirstOrDefaultAsync(ct);

            if (propertyInfo == null)
            {
                throw new NotFoundException("Property not found.");
            }

            var ratingRow = await _context.VwRentalPropertyRatings
                .AsNoTracking()
                .Where(r => r.PropertyId == propertyId)
                .Select(r => new { AvgRating = r.AvgRating ?? 0m, ReviewCount = r.ReviewCount ?? 0 })
                .FirstOrDefaultAsync(ct);

            var query = _context.PropertyReviews
                .AsNoTracking()
                .Where(r => r.PropertyId == propertyId);

            var totalCount = await query.CountAsync(ct);
            var items = await query
                .OrderByDescending(r => r.CreatedAt)
                .Skip(pagination.Skip)
                .Take(pagination.PageSize)
                .Select(r => new PropertyReviewItemDto
                {
                    TenantId = r.TenantId,
                    TenantName = r.Tenant.User.Fname + " " + r.Tenant.User.Lname,
                    PropertyId = r.PropertyId,
                    PropertyAddress = r.Property.Address,
                    District = r.Property.District,
                    Rate = r.Rate,
                    Comment = r.Comment,
                    CreatedAt = r.CreatedAt
                })
                .ToListAsync(ct);

            foreach (var item in items)
            {
                item.CreatedAt = AppClock.AsUtc(item.CreatedAt);
            }

            return new PropertyReviewsSummaryDto
            {
                PropertyId = propertyInfo.PropertyId,
                PropertyAddress = propertyInfo.Address,
                AvgRating = ratingRow?.AvgRating ?? 0m,
                ReviewCount = ratingRow?.ReviewCount ?? totalCount,
                Reviews = PagedResult<PropertyReviewItemDto>.Create(items, totalCount, pagination.PageNumber, pagination.PageSize)
            };
        }

        public async Task<TenantMyReviewsOverviewDto> GetTenantMyReviewsOverviewAsync(
            int tenantId,
            CancellationToken ct = default)
        {
            var isTenant = await _context.Tenants
                .AnyAsync(t => t.UserId == tenantId, ct);

            if (!isTenant)
            {
                throw new ForbiddenException("Access denied. Only tenants can access tenant review management.");
            }

            var propertyReviews = await _context.PropertyReviews
                .AsNoTracking()
                .Where(r => r.TenantId == tenantId)
                .OrderByDescending(r => r.CreatedAt)
                .Select(r => new PropertyReviewItemDto
                {
                    TenantId = r.TenantId,
                    TenantName = r.Tenant.User.Fname + " " + r.Tenant.User.Lname,
                    PropertyId = r.PropertyId,
                    PropertyAddress = r.Property.Address,
                    District = r.Property.District,
                    Rate = r.Rate,
                    Comment = r.Comment,
                    CreatedAt = r.CreatedAt
                })
                .ToListAsync(ct);

            var landlordReviews = await _context.LandlordReviews
                .AsNoTracking()
                .Where(r => r.TenantId == tenantId)
                .OrderByDescending(r => r.CreatedAt)
                .Select(r => new LandlordReviewItemDto
                {
                    TenantId = r.TenantId,
                    TenantName = r.Tenant.User.Fname + " " + r.Tenant.User.Lname,
                    LandlordId = r.LandlordId,
                    LandlordName = r.Landlord.User.Fname + " " + r.Landlord.User.Lname,
                    Rate = r.Rate,
                    Comment = r.Comment,
                    CreatedAt = r.CreatedAt
                })
                .ToListAsync(ct);

            foreach (var review in propertyReviews)
            {
                review.CreatedAt = AppClock.AsUtc(review.CreatedAt);
            }

            foreach (var review in landlordReviews)
            {
                review.CreatedAt = AppClock.AsUtc(review.CreatedAt);
            }

            var leasedTargets = await _context.LeaseContracts
                .AsNoTracking()
                .Where(l => l.Application.TenantId == tenantId)
                .Select(l => new
                {
                    l.Application.Property.PropertyId,
                    PropertyAddress = l.Application.Property.Address,
                    l.Application.Property.District,
                    l.Application.Property.LandlordId,
                    LandlordName = l.Application.Property.Landlord.User.Fname + " " + l.Application.Property.Landlord.User.Lname,
                    LandlordUserName = l.Application.Property.Landlord.User.UserName
                })
                .ToListAsync(ct);

            var propReviewMap = propertyReviews.ToDictionary(r => r.PropertyId);
            var landlordReviewMap = landlordReviews.ToDictionary(r => r.LandlordId);

            var eligibleProperties = leasedTargets
                .GroupBy(t => t.PropertyId)
                .Select(g => g.First())
                .OrderBy(t => t.PropertyAddress)
                .Select(t => new EligiblePropertyReviewTargetDto
                {
                    PropertyId = t.PropertyId,
                    PropertyAddress = t.PropertyAddress,
                    District = t.District,
                    LandlordId = t.LandlordId,
                    LandlordName = t.LandlordName,
                    ExistingReview = propReviewMap.GetValueOrDefault(t.PropertyId)
                })
                .ToList();

            var eligibleLandlords = leasedTargets
                .GroupBy(t => t.LandlordId)
                .Select(g => g.First())
                .OrderBy(t => t.LandlordName)
                .Select(t => new EligibleLandlordReviewTargetDto
                {
                    LandlordId = t.LandlordId,
                    LandlordName = t.LandlordName,
                    LandlordUserName = t.LandlordUserName,
                    ExistingReview = landlordReviewMap.GetValueOrDefault(t.LandlordId)
                })
                .ToList();

            return new TenantMyReviewsOverviewDto
            {
                EligibleProperties = eligibleProperties,
                EligibleLandlords = eligibleLandlords,
                PropertyReviews = propertyReviews,
                LandlordReviews = landlordReviews
            };
        }

        public async Task<PropertyReviewItemDto> UpsertPropertyReviewAsync(
            int tenantId,
            UpsertPropertyReviewDto dto,
            CancellationToken ct = default)
        {
            var isTenant = await _context.Tenants
                .AnyAsync(t => t.UserId == tenantId, ct);

            if (!isTenant)
            {
                throw new ForbiddenException("Access denied. Only tenants can submit property reviews.");
            }

            var propertyExists = await _context.RentalProperties
                .AsNoTracking()
                .AnyAsync(p => p.PropertyId == dto.PropertyId, ct);

            if (!propertyExists)
            {
                throw new NotFoundException("Property not found.");
            }

            var hasLease = await _context.LeaseContracts
                .AsNoTracking()
                .AnyAsync(l => l.Application.TenantId == tenantId && l.Application.PropertyId == dto.PropertyId, ct);

            if (!hasLease)
            {
                throw new ForbiddenException("You can only review properties you have leased.");
            }

            string? cleanedComment = null;
            if (!string.IsNullOrWhiteSpace(dto.Comment))
            {
                cleanedComment = dto.Comment.Trim();
            }

            var nowUtc = AppClock.UtcNowSeconds;

            var existing = await _context.PropertyReviews
                .FirstOrDefaultAsync(r => r.TenantId == tenantId && r.PropertyId == dto.PropertyId, ct);

            if (existing != null)
            {
                existing.Rate = dto.Rate;
                existing.Comment = cleanedComment;
                existing.CreatedAt = nowUtc;
            }
            else
            {
                _context.PropertyReviews.Add(new PropertyReview
                {
                    TenantId = tenantId,
                    PropertyId = dto.PropertyId,
                    Rate = dto.Rate,
                    Comment = cleanedComment,
                    CreatedAt = nowUtc
                });
            }

            await _context.SaveChangesAsync(ct);

            var result = await _context.PropertyReviews
                .AsNoTracking()
                .Where(r => r.TenantId == tenantId && r.PropertyId == dto.PropertyId)
                .Select(r => new PropertyReviewItemDto
                {
                    TenantId = r.TenantId,
                    TenantName = r.Tenant.User.Fname + " " + r.Tenant.User.Lname,
                    PropertyId = r.PropertyId,
                    PropertyAddress = r.Property.Address,
                    District = r.Property.District,
                    Rate = r.Rate,
                    Comment = r.Comment,
                    CreatedAt = r.CreatedAt
                })
                .FirstAsync(ct);

            result.CreatedAt = AppClock.AsUtc(result.CreatedAt);
            return result;
        }

        public async Task DeletePropertyReviewAsync(int tenantId, int propertyId, CancellationToken ct = default)
        {
            var isTenant = await _context.Tenants
                .AnyAsync(t => t.UserId == tenantId, ct);

            if (!isTenant)
            {
                throw new ForbiddenException("Access denied. Only tenants can delete their property reviews.");
            }

            var review = await _context.PropertyReviews
                .FirstOrDefaultAsync(r => r.TenantId == tenantId && r.PropertyId == propertyId, ct);

            if (review == null)
            {
                throw new NotFoundException("Property review not found.");
            }

            _context.PropertyReviews.Remove(review);
            await _context.SaveChangesAsync(ct);
        }

        public async Task<LandlordReviewItemDto> UpsertLandlordReviewAsync(
            int tenantId,
            UpsertLandlordReviewDto dto,
            CancellationToken ct = default)
        {
            var isTenant = await _context.Tenants
                .AnyAsync(t => t.UserId == tenantId, ct);

            if (!isTenant)
            {
                throw new ForbiddenException("Access denied. Only tenants can submit landlord reviews.");
            }

            var landlordExists = await _context.Landlords
                .AsNoTracking()
                .AnyAsync(l => l.UserId == dto.LandlordId, ct);

            if (!landlordExists)
            {
                throw new NotFoundException("Landlord not found.");
            }

            var hasLease = await _context.LeaseContracts
                .AsNoTracking()
                .AnyAsync(l => l.Application.TenantId == tenantId && l.Application.Property.LandlordId == dto.LandlordId, ct);

            if (!hasLease)
            {
                throw new ForbiddenException("You can only review landlords you have leased a property from.");
            }

            string? cleanedComment = null;
            if (!string.IsNullOrWhiteSpace(dto.Comment))
            {
                cleanedComment = dto.Comment.Trim();
            }

            var nowUtc = AppClock.UtcNowSeconds;

            var existing = await _context.LandlordReviews
                .FirstOrDefaultAsync(r => r.TenantId == tenantId && r.LandlordId == dto.LandlordId, ct);

            if (existing != null)
            {
                existing.Rate = dto.Rate;
                existing.Comment = cleanedComment;
                existing.CreatedAt = nowUtc;
            }
            else
            {
                _context.LandlordReviews.Add(new LandlordReview
                {
                    TenantId = tenantId,
                    LandlordId = dto.LandlordId,
                    Rate = dto.Rate,
                    Comment = cleanedComment,
                    CreatedAt = nowUtc
                });
            }

            await _context.SaveChangesAsync(ct);

            var result = await _context.LandlordReviews
                .AsNoTracking()
                .Where(r => r.TenantId == tenantId && r.LandlordId == dto.LandlordId)
                .Select(r => new LandlordReviewItemDto
                {
                    TenantId = r.TenantId,
                    TenantName = r.Tenant.User.Fname + " " + r.Tenant.User.Lname,
                    LandlordId = r.LandlordId,
                    LandlordName = r.Landlord.User.Fname + " " + r.Landlord.User.Lname,
                    Rate = r.Rate,
                    Comment = r.Comment,
                    CreatedAt = r.CreatedAt
                })
                .FirstAsync(ct);

            result.CreatedAt = AppClock.AsUtc(result.CreatedAt);
            return result;
        }

        public async Task DeleteLandlordReviewAsync(int tenantId, int landlordId, CancellationToken ct = default)
        {
            var isTenant = await _context.Tenants
                .AnyAsync(t => t.UserId == tenantId, ct);

            if (!isTenant)
            {
                throw new ForbiddenException("Access denied. Only tenants can delete their landlord reviews.");
            }

            var review = await _context.LandlordReviews
                .FirstOrDefaultAsync(r => r.TenantId == tenantId && r.LandlordId == landlordId, ct);

            if (review == null)
            {
                throw new NotFoundException("Landlord review not found.");
            }

            _context.LandlordReviews.Remove(review);
            await _context.SaveChangesAsync(ct);
        }

        public async Task<LandlordReviewsDashboardDto> GetLandlordReviewsDashboardAsync(
            int landlordId,
            int? propertyId,
            PaginationParams pagination,
            CancellationToken ct = default)
        {
            var landlordName = await _context.Landlords
                .AsNoTracking()
                .Where(l => l.UserId == landlordId)
                .Select(l => l.User.Fname + " " + l.User.Lname)
                .FirstOrDefaultAsync(ct);

            if (landlordName == null)
            {
                throw new ForbiddenException("Access denied. Only landlords can access this reviews dashboard.");
            }

            if (propertyId.HasValue)
            {
                var ownerId = await _context.RentalProperties
                    .AsNoTracking()
                    .Where(p => p.PropertyId == propertyId.Value)
                    .Select(p => (int?)p.LandlordId)
                    .FirstOrDefaultAsync(ct);

                if (ownerId == null)
                {
                    throw new NotFoundException("Property not found.");
                }

                if (ownerId.Value != landlordId)
                {
                    throw new ForbiddenException("Access denied. You can only filter reviews for your own properties.");
                }
            }

            var landlordRating = await _context.VwLandlordRatings
                .AsNoTracking()
                .Where(r => r.LandlordId == landlordId)
                .Select(r => new { AvgRating = r.AvgRating ?? 0m, ReviewCount = r.ReviewCount ?? 0 })
                .FirstOrDefaultAsync(ct);

            var ownedProperties = await _context.RentalProperties
                .AsNoTracking()
                .Where(p => p.LandlordId == landlordId)
                .OrderBy(p => p.Address)
                .Select(p => new
                {
                    p.PropertyId,
                    p.Address,
                    p.District
                })
                .ToListAsync(ct);

            var propIds = ownedProperties.Select(p => p.PropertyId).ToList();
            var propRatingsLookup = new Dictionary<int, PropertyRatingSummary>();
            if (propIds.Count > 0)
            {
                propRatingsLookup = await _context.VwRentalPropertyRatings
                    .AsNoTracking()
                    .Where(r => propIds.Contains(r.PropertyId))
                    .ToDictionaryAsync(
                        r => r.PropertyId,
                        r => new PropertyRatingSummary
                        {
                            AvgRating = r.AvgRating ?? 0m,
                            ReviewCount = r.ReviewCount ?? 0
                        },
                        ct);
            }

            var propertyOptions = new List<LandlordPropertyOptionDto>();
            foreach (var prop in ownedProperties)
            {
                decimal avgRating = 0m;
                int reviewCount = 0;
                if (propRatingsLookup.TryGetValue(prop.PropertyId, out var stat))
                {
                    avgRating = stat.AvgRating;
                    reviewCount = stat.ReviewCount;
                }

                propertyOptions.Add(new LandlordPropertyOptionDto
                {
                    PropertyId = prop.PropertyId,
                    Address = prop.Address,
                    District = prop.District,
                    AvgRating = avgRating,
                    ReviewCount = reviewCount
                });
            }

            var totalPropReviewCount = propertyOptions.Sum(p => p.ReviewCount);
            var weightedSum = propertyOptions.Sum(p => p.AvgRating * p.ReviewCount);
            var overallPropAvg = 0m;
            if (totalPropReviewCount > 0)
            {
                overallPropAvg = Math.Round(weightedSum / totalPropReviewCount, 2);
            }

            var propReviewsQuery = _context.PropertyReviews
                .AsNoTracking()
                .Where(r => r.Property.LandlordId == landlordId);

            if (propertyId.HasValue)
            {
                propReviewsQuery = propReviewsQuery.Where(r => r.PropertyId == propertyId.Value);
            }

            var filteredTotal = await propReviewsQuery.CountAsync(ct);
            var propReviewsPage = await propReviewsQuery
                .OrderByDescending(r => r.CreatedAt)
                .Skip(pagination.Skip)
                .Take(pagination.PageSize)
                .Select(r => new PropertyReviewItemDto
                {
                    TenantId = r.TenantId,
                    TenantName = r.Tenant.User.Fname + " " + r.Tenant.User.Lname,
                    PropertyId = r.PropertyId,
                    PropertyAddress = r.Property.Address,
                    District = r.Property.District,
                    Rate = r.Rate,
                    Comment = r.Comment,
                    CreatedAt = r.CreatedAt
                })
                .ToListAsync(ct);

            var landlordReviews = await _context.LandlordReviews
                .AsNoTracking()
                .Where(r => r.LandlordId == landlordId)
                .OrderByDescending(r => r.CreatedAt)
                .Select(r => new LandlordReviewItemDto
                {
                    TenantId = r.TenantId,
                    TenantName = r.Tenant.User.Fname + " " + r.Tenant.User.Lname,
                    LandlordId = r.LandlordId,
                    LandlordName = landlordName,
                    Rate = r.Rate,
                    Comment = r.Comment,
                    CreatedAt = r.CreatedAt
                })
                .ToListAsync(ct);

            var myTenantReviews = await _context.TenantReviews
                .AsNoTracking()
                .Where(r => r.LandlordId == landlordId)
                .OrderByDescending(r => r.CreatedAt)
                .Select(r => new TenantReviewItemDto
                {
                    LandlordId = r.LandlordId,
                    LandlordName = landlordName,
                    TenantId = r.TenantId,
                    TenantName = r.Tenant.User.Fname + " " + r.Tenant.User.Lname,
                    Rate = r.Rate,
                    Comment = r.Comment,
                    CreatedAt = r.CreatedAt
                })
                .ToListAsync(ct);

            foreach (var review in propReviewsPage)
            {
                review.CreatedAt = AppClock.AsUtc(review.CreatedAt);
            }

            foreach (var review in landlordReviews)
            {
                review.CreatedAt = AppClock.AsUtc(review.CreatedAt);
            }

            foreach (var review in myTenantReviews)
            {
                review.CreatedAt = AppClock.AsUtc(review.CreatedAt);
            }

            return new LandlordReviewsDashboardDto
            {
                LandlordId = landlordId,
                LandlordName = landlordName,
                LandlordAvgRating = landlordRating?.AvgRating ?? 0m,
                LandlordReviewCount = landlordRating?.ReviewCount ?? landlordReviews.Count,
                OverallPropertyAvgRating = overallPropAvg,
                TotalPropertyReviewsCount = totalPropReviewCount,
                Properties = propertyOptions,
                PropertyReviews = PagedResult<PropertyReviewItemDto>.Create(
                    propReviewsPage,
                    filteredTotal,
                    pagination.PageNumber,
                    pagination.PageSize),
                LandlordReviews = landlordReviews,
                MyTenantReviews = myTenantReviews
            };
        }

        public async Task<TenantReviewItemDto> UpsertTenantReviewAsync(
            int landlordId,
            UpsertTenantReviewDto dto,
            CancellationToken ct = default)
        {
            var isLandlord = await _context.Landlords
                .AnyAsync(l => l.UserId == landlordId, ct);

            if (!isLandlord)
            {
                throw new ForbiddenException("Access denied. Only landlords can review tenants.");
            }

            var tenantExists = await _context.Tenants
                .AsNoTracking()
                .AnyAsync(t => t.UserId == dto.TenantId, ct);

            if (!tenantExists)
            {
                throw new NotFoundException("Tenant not found.");
            }

            var hasLeaseWithLandlord = await _context.LeaseContracts
                .AsNoTracking()
                .AnyAsync(l =>
                    l.Application.TenantId == dto.TenantId
                    && l.Application.Property.LandlordId == landlordId, ct);

            if (!hasLeaseWithLandlord)
            {
                throw new ForbiddenException("You can only rate tenants who have a lease contract on one of your properties.");
            }

            string? cleanedComment = null;
            if (!string.IsNullOrWhiteSpace(dto.Comment))
            {
                cleanedComment = dto.Comment.Trim();
            }

            var nowUtc = AppClock.UtcNowSeconds;

            var existing = await _context.TenantReviews
                .FirstOrDefaultAsync(r => r.LandlordId == landlordId && r.TenantId == dto.TenantId, ct);

            if (existing != null)
            {
                existing.Rate = dto.Rate;
                existing.Comment = cleanedComment;
                existing.CreatedAt = nowUtc;
            }
            else
            {
                _context.TenantReviews.Add(new TenantReview
                {
                    LandlordId = landlordId,
                    TenantId = dto.TenantId,
                    Rate = dto.Rate,
                    Comment = cleanedComment,
                    CreatedAt = nowUtc
                });
            }

            await _context.SaveChangesAsync(ct);

            var result = await _context.TenantReviews
                .AsNoTracking()
                .Where(r => r.LandlordId == landlordId && r.TenantId == dto.TenantId)
                .Select(r => new TenantReviewItemDto
                {
                    LandlordId = r.LandlordId,
                    LandlordName = r.Landlord.User.Fname + " " + r.Landlord.User.Lname,
                    TenantId = r.TenantId,
                    TenantName = r.Tenant.User.Fname + " " + r.Tenant.User.Lname,
                    Rate = r.Rate,
                    Comment = r.Comment,
                    CreatedAt = r.CreatedAt
                })
                .FirstAsync(ct);

            result.CreatedAt = AppClock.AsUtc(result.CreatedAt);
            return result;
        }

        public async Task DeleteTenantReviewAsync(int landlordId, int tenantId, CancellationToken ct = default)
        {
            var isLandlord = await _context.Landlords
                .AnyAsync(l => l.UserId == landlordId, ct);

            if (!isLandlord)
            {
                throw new ForbiddenException("Access denied. Only landlords can delete their tenant reviews.");
            }

            var review = await _context.TenantReviews
                .FirstOrDefaultAsync(r => r.LandlordId == landlordId && r.TenantId == tenantId, ct);

            if (review == null)
            {
                throw new NotFoundException("Tenant review not found.");
            }

            _context.TenantReviews.Remove(review);
            await _context.SaveChangesAsync(ct);
        }

        public async Task<TenantReviewsSummaryDto> GetTenantReviewsForLandlordAsync(
            int landlordId,
            int tenantId,
            PaginationParams pagination,
            CancellationToken ct = default)
        {
            var isLandlord = await _context.Landlords
                .AnyAsync(l => l.UserId == landlordId, ct);

            if (!isLandlord)
            {
                throw new ForbiddenException("Access denied. Only landlords can view tenant review history.");
            }

            var tenantInfo = await _context.Tenants
                .AsNoTracking()
                .Where(t => t.UserId == tenantId)
                .Select(t => new
                {
                    t.UserId,
                    FullName = t.User.Fname + " " + t.User.Lname,
                    t.User.UserName
                })
                .FirstOrDefaultAsync(ct);

            if (tenantInfo == null)
            {
                throw new NotFoundException("Tenant not found.");
            }

            var hasLease = await _context.LeaseContracts
                .AsNoTracking()
                .AnyAsync(l =>
                    l.Application.TenantId == tenantId
                    && l.Application.Property.LandlordId == landlordId, ct);

            var hasInteraction = hasLease;
            if (!hasInteraction)
            {
                hasInteraction = await _context.RentalApplications
                    .AsNoTracking()
                    .AnyAsync(a => a.TenantId == tenantId && a.Property.LandlordId == landlordId, ct);
            }

            if (!hasInteraction)
            {
                hasInteraction = await _context.PropertyViewings
                    .AsNoTracking()
                    .AnyAsync(v => v.TenantId == tenantId && v.Property.LandlordId == landlordId, ct);
            }

            if (!hasInteraction)
            {
                throw new ForbiddenException("Access denied. You can only inspect reviews for tenants who interacted with your properties.");
            }

            var ratingRow = await _context.VwTenantRatings
                .AsNoTracking()
                .Where(r => r.TenantId == tenantId)
                .Select(r => new { AvgRating = r.AvgRating ?? 0m, ReviewCount = r.ReviewCount ?? 0 })
                .FirstOrDefaultAsync(ct);

            var myReview = await _context.TenantReviews
                .AsNoTracking()
                .Where(r => r.LandlordId == landlordId && r.TenantId == tenantId)
                .Select(r => new TenantReviewItemDto
                {
                    LandlordId = r.LandlordId,
                    LandlordName = r.Landlord.User.Fname + " " + r.Landlord.User.Lname,
                    TenantId = r.TenantId,
                    TenantName = tenantInfo.FullName,
                    Rate = r.Rate,
                    Comment = r.Comment,
                    CreatedAt = r.CreatedAt
                })
                .FirstOrDefaultAsync(ct);

            var query = _context.TenantReviews
                .AsNoTracking()
                .Where(r => r.TenantId == tenantId);

            var totalCount = await query.CountAsync(ct);
            var items = await query
                .OrderByDescending(r => r.CreatedAt)
                .Skip(pagination.Skip)
                .Take(pagination.PageSize)
                .Select(r => new TenantReviewItemDto
                {
                    LandlordId = r.LandlordId,
                    LandlordName = r.Landlord.User.Fname + " " + r.Landlord.User.Lname,
                    TenantId = r.TenantId,
                    TenantName = tenantInfo.FullName,
                    Rate = r.Rate,
                    Comment = r.Comment,
                    CreatedAt = r.CreatedAt
                })
                .ToListAsync(ct);

            if (myReview != null)
            {
                myReview.CreatedAt = AppClock.AsUtc(myReview.CreatedAt);
            }

            foreach (var item in items)
            {
                item.CreatedAt = AppClock.AsUtc(item.CreatedAt);
            }

            return new TenantReviewsSummaryDto
            {
                TenantId = tenantInfo.UserId,
                TenantName = tenantInfo.FullName,
                TenantUserName = tenantInfo.UserName,
                AvgRating = ratingRow?.AvgRating ?? 0m,
                ReviewCount = ratingRow?.ReviewCount ?? totalCount,
                CanRate = hasLease,
                MyReview = myReview,
                Reviews = PagedResult<TenantReviewItemDto>.Create(items, totalCount, pagination.PageNumber, pagination.PageSize)
            };
        }
    }
}

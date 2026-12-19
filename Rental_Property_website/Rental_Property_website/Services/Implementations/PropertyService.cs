using System.Data;
using Microsoft.Data.SqlClient;
using Microsoft.EntityFrameworkCore;
using Rental_Property_website.Data;
using Rental_Property_website.DTOs.Amenities;
using Rental_Property_website.DTOs.Common;
using Rental_Property_website.DTOs.Properties;
using Rental_Property_website.Exceptions;
using Rental_Property_website.Models;
using Rental_Property_website.Services.Interfaces;

namespace Rental_Property_website.Services.Implementations
{
    public class PropertyService : IPropertyService
    {
        private static readonly HashSet<string> ValidStatuses = new HashSet<string>(StringComparer.OrdinalIgnoreCase)
        {
            "Pending Approval", "Available", "Rented", "Under Maintenance", "Inactive"
        };

        private static readonly HashSet<string> LandlordAllowedStatuses = new HashSet<string>(StringComparer.OrdinalIgnoreCase)
        {
            "Available", "Under Maintenance", "Inactive"
        };

        private readonly AppDbContext _context;
        private readonly ILogger<PropertyService> _logger;

        public PropertyService(AppDbContext context, ILogger<PropertyService> logger)
        {
            _context = context;
            _logger = logger;
        }

        private sealed class PropertySearchRow
        {
            public int PropertyId { get; set; }
            public int LandlordId { get; set; }
            public string LandlordName { get; set; } = string.Empty;
            public string LandlordUserName { get; set; } = string.Empty;
            public string? LandlordPhone { get; set; }
            public int? AdminId { get; set; }
            public string Address { get; set; } = string.Empty;
            public string District { get; set; } = string.Empty;
            public int RoomsCount { get; set; }
            public int BathroomsCount { get; set; }
            public decimal Size { get; set; }
            public decimal Price { get; set; }
            public int? MaxOccupants { get; set; }
            public string Status { get; set; } = string.Empty;
            public string? Description { get; set; }
            public decimal AvgRating { get; set; }
            public int ReviewCount { get; set; }
        }

        private sealed class PropertyRatingSummary
        {
            public decimal AvgRating { get; init; }
            public int ReviewCount { get; init; }
        }

        private static IQueryable<PropertyResponseDto> ProjectPropertyDtos(IQueryable<RentalProperty> query)
        {
            return query.Select(p => new PropertyResponseDto
            {
                PropertyId = p.PropertyId,
                LandlordId = p.LandlordId,
                LandlordName = p.Landlord.User.Fname + " " + p.Landlord.User.Lname,
                LandlordUserName = p.Landlord.User.UserName,
                LandlordPhone = p.Landlord.User.Phone,
                AdminId = p.AdminId,
                Address = p.Address,
                District = p.District,
                RoomsCount = p.RoomsCount,
                BathroomsCount = p.BathroomsCount,
                Size = p.Size,
                Price = p.Price,
                MaxOccupants = p.MaxOccupants,
                Status = p.Status,
                Description = p.Description,
                AvgRating = 0m,
                ReviewCount = 0,
                Amenities = p.Amenities
                    .OrderBy(a => a.Name)
                    .Select(a => new AmenityDto
                    {
                        AmenityId = a.AmenityId,
                        Name = a.Name,
                        Description = a.Description
                    })
                    .ToList()
            });
        }

        private async Task PopulateRatingsAsync(List<PropertyResponseDto> items, CancellationToken ct)
        {
            if (items.Count == 0)
            {
                return;
            }

            var ids = items.Select(i => i.PropertyId).Distinct().ToList();
            var ratings = await _context.VwRentalPropertyRatings
                .AsNoTracking()
                .Where(r => ids.Contains(r.PropertyId))
                .ToDictionaryAsync(
                    r => r.PropertyId,
                    r => new PropertyRatingSummary
                    {
                        AvgRating = r.AvgRating ?? 0m,
                        ReviewCount = r.ReviewCount ?? 0
                    },
                    ct);

            foreach (var item in items)
            {
                if (ratings.TryGetValue(item.PropertyId, out var rating))
                {
                    item.AvgRating = rating.AvgRating;
                    item.ReviewCount = rating.ReviewCount;
                }
            }
        }

        private async Task<PropertyResponseDto> LoadProjectedPropertyByIdAsync(int propertyId, CancellationToken ct)
        {
            var propertyQuery = _context.RentalProperties
                .AsNoTracking()
                .Where(p => p.PropertyId == propertyId);

            var dto = await ProjectPropertyDtos(propertyQuery).FirstOrDefaultAsync(ct);

            if (dto == null)
            {
                throw new NotFoundException("Property not found.");
            }

            await PopulateRatingsAsync(new List<PropertyResponseDto> { dto }, ct);
            return dto;
        }

        private static List<int> ParseAmenityIds(PropertyFilterDto filter)
        {
            var ids = new HashSet<int>();
            if (filter.AmenityId.HasValue && filter.AmenityId.Value > 0)
            {
                ids.Add(filter.AmenityId.Value);
            }

            if (!string.IsNullOrWhiteSpace(filter.AmenityIds))
            {
                var parts = filter.AmenityIds.Split(',', StringSplitOptions.RemoveEmptyEntries | StringSplitOptions.TrimEntries);
                foreach (var part in parts)
                {
                    if (int.TryParse(part, out var parsed) && parsed > 0)
                    {
                        ids.Add(parsed);
                    }
                }
            }

            return ids.OrderBy(id => id).ToList();
        }

        private static string EscapeSqlLikePattern(string value)
        {
            return value
                .Replace("[", "[[]")
                .Replace("%", "[%]")
                .Replace("_", "[_]");
        }

        private static string TruncateText(string value, int maxLength)
        {
            if (value.Length <= maxLength)
            {
                return value;
            }

            return value.Substring(0, maxLength);
        }

        public async Task<PagedResult<PropertyResponseDto>> GetAvailableAsync(PropertyFilterDto filter, CancellationToken ct = default)
        {
            if (filter.MinPrice.HasValue && filter.MaxPrice.HasValue && filter.MinPrice.Value > filter.MaxPrice.Value)
            {
                throw new BadRequestException("Minimum price cannot be greater than maximum price.");
            }

            await LeaseLifecycleHelper.SyncExpiredLeasesAsync(_context, ct);

            var requestedAmenityIds = ParseAmenityIds(filter);

            string? amenityIdsParamValue = null;
            if (requestedAmenityIds.Count > 0)
            {
                amenityIdsParamValue = string.Join(",", requestedAmenityIds);
            }

            string? trimmedDistrict = null;
            string? sqlDistrictParam = null;
            if (!string.IsNullOrWhiteSpace(filter.District))
            {
                trimmedDistrict = filter.District.Trim();
                var escapedDistrict = EscapeSqlLikePattern(trimmedDistrict);
                if (escapedDistrict.Length <= 100)
                {
                    sqlDistrictParam = escapedDistrict;
                }
            }

            List<PropertySearchRow> rows;
            try
            {
                rows = await _context.Database
                    .SqlQueryRaw<PropertySearchRow>(
                        "EXEC [dbo].[sp_Property_Search] @District, @MinPrice, @MaxPrice, @MinRooms, @AmenityIDs",
                        new SqlParameter("@District", SqlDbType.NVarChar, 100) { Value = (object?)sqlDistrictParam ?? DBNull.Value },
                        new SqlParameter("@MinPrice", SqlDbType.Decimal) { Precision = 12, Scale = 2, Value = (object?)filter.MinPrice ?? DBNull.Value },
                        new SqlParameter("@MaxPrice", SqlDbType.Decimal) { Precision = 12, Scale = 2, Value = (object?)filter.MaxPrice ?? DBNull.Value },
                        new SqlParameter("@MinRooms", SqlDbType.Int) { Value = (object?)filter.MinRooms ?? DBNull.Value },
                        new SqlParameter("@AmenityIDs", SqlDbType.NVarChar, -1) { Value = (object?)amenityIdsParamValue ?? DBNull.Value })
                    .ToListAsync(ct);
            }
            catch (SqlException ex) when (ex.Number == 2812)
            {
                _logger.LogWarning(
                    "Stored procedure dbo.sp_Property_Search was not found (SQL error {SqlNumber}). Falling back to EF Core query until migration AddSpPropertySearch is applied.",
                    ex.Number);
                rows = await FallbackSearchAvailableAsync(trimmedDistrict, filter.MinPrice, filter.MaxPrice, filter.MinRooms, requestedAmenityIds, ct);
            }

            var searchTokens = SearchQueryHelper.Tokenize(filter.Search);
            IEnumerable<PropertySearchRow> filteredRows = rows;

            if (!string.IsNullOrWhiteSpace(trimmedDistrict))
            {
                var literalDistrict = trimmedDistrict;
                filteredRows = filteredRows.Where(r =>
                    r.District.Contains(literalDistrict, StringComparison.OrdinalIgnoreCase));
            }

            if (searchTokens.Length > 0)
            {
                filteredRows = filteredRows.Where(r => searchTokens.All(token =>
                    r.Address.Contains(token, StringComparison.OrdinalIgnoreCase)
                    || r.District.Contains(token, StringComparison.OrdinalIgnoreCase)
                    || (r.Description != null && r.Description.Contains(token, StringComparison.OrdinalIgnoreCase))
                    || r.LandlordName.Contains(token, StringComparison.OrdinalIgnoreCase)
                    || r.LandlordUserName.Contains(token, StringComparison.OrdinalIgnoreCase)));
            }

            var sortKey = filter.SortBy?.Trim().ToLowerInvariant();
            IOrderedEnumerable<PropertySearchRow> orderedRows;
            switch (sortKey)
            {
                case "price_asc":
                    orderedRows = filteredRows
                        .OrderBy(r => r.Price)
                        .ThenByDescending(r => r.AvgRating)
                        .ThenByDescending(r => r.PropertyId);
                    break;
                case "price_desc":
                    orderedRows = filteredRows
                        .OrderByDescending(r => r.Price)
                        .ThenByDescending(r => r.AvgRating)
                        .ThenByDescending(r => r.PropertyId);
                    break;
                case "newest":
                    orderedRows = filteredRows.OrderByDescending(r => r.PropertyId);
                    break;
                default:
                    orderedRows = filteredRows
                        .OrderByDescending(r => r.AvgRating)
                        .ThenBy(r => r.Price)
                        .ThenByDescending(r => r.PropertyId);
                    break;
            }

            var matchedList = orderedRows.ToList();
            var totalCount = matchedList.Count;
            var safePage = filter.SafePage;
            var safePageSize = filter.SafePageSize;
            var pagedRows = matchedList
                .Skip((safePage - 1) * safePageSize)
                .Take(safePageSize)
                .ToList();

            var pagePropertyIds = pagedRows.Select(r => r.PropertyId).ToList();
            var amenitiesLookup = new Dictionary<int, List<AmenityDto>>();

            if (pagePropertyIds.Count > 0)
            {
                var propertyAmenityPairs = await _context.RentalProperties
                    .AsNoTracking()
                    .Where(p => pagePropertyIds.Contains(p.PropertyId))
                    .Select(p => new
                    {
                        p.PropertyId,
                        Amenities = p.Amenities
                            .OrderBy(a => a.Name)
                            .Select(a => new AmenityDto
                            {
                                AmenityId = a.AmenityId,
                                Name = a.Name,
                                Description = a.Description
                            })
                            .ToList()
                    })
                    .ToListAsync(ct);

                amenitiesLookup = propertyAmenityPairs.ToDictionary(x => x.PropertyId, x => x.Amenities);
            }

            var items = new List<PropertyResponseDto>();
            foreach (var r in pagedRows)
            {
                var amenities = amenitiesLookup.GetValueOrDefault(r.PropertyId) ?? new List<AmenityDto>();
                items.Add(new PropertyResponseDto
                {
                    PropertyId = r.PropertyId,
                    LandlordId = r.LandlordId,
                    LandlordName = r.LandlordName,
                    LandlordUserName = r.LandlordUserName,
                    LandlordPhone = r.LandlordPhone,
                    AdminId = r.AdminId,
                    Address = r.Address,
                    District = r.District,
                    RoomsCount = r.RoomsCount,
                    BathroomsCount = r.BathroomsCount,
                    Size = r.Size,
                    Price = r.Price,
                    MaxOccupants = r.MaxOccupants,
                    Status = r.Status,
                    Description = r.Description,
                    AvgRating = r.AvgRating,
                    ReviewCount = r.ReviewCount,
                    Amenities = amenities
                });
            }

            return PagedResult<PropertyResponseDto>.Create(items, totalCount, safePage, safePageSize);
        }

        private async Task<List<PropertySearchRow>> FallbackSearchAvailableAsync(
            string? district,
            decimal? minPrice,
            decimal? maxPrice,
            int? minRooms,
            List<int> amenityIds,
            CancellationToken ct)
        {
            var query = _context.RentalProperties
                .AsNoTracking()
                .Where(p => p.Status == "Available");

            if (!string.IsNullOrWhiteSpace(district))
            {
                var normalizedDistrict = district.ToLower();
                query = query.Where(p => p.District.ToLower().Contains(normalizedDistrict));
            }

            if (minPrice.HasValue)
            {
                query = query.Where(p => p.Price >= minPrice.Value);
            }

            if (maxPrice.HasValue)
            {
                query = query.Where(p => p.Price <= maxPrice.Value);
            }

            if (minRooms.HasValue)
            {
                query = query.Where(p => p.RoomsCount >= minRooms.Value);
            }

            foreach (var amenityId in amenityIds)
            {
                var targetId = amenityId;
                query = query.Where(p => p.Amenities.Any(a => a.AmenityId == targetId));
            }

            return await query
                .Select(p => new PropertySearchRow
                {
                    PropertyId = p.PropertyId,
                    LandlordId = p.LandlordId,
                    LandlordName = p.Landlord.User.Fname + " " + p.Landlord.User.Lname,
                    LandlordUserName = p.Landlord.User.UserName,
                    LandlordPhone = p.Landlord.User.Phone,
                    AdminId = p.AdminId,
                    Address = p.Address,
                    District = p.District,
                    RoomsCount = p.RoomsCount,
                    BathroomsCount = p.BathroomsCount,
                    Size = p.Size,
                    Price = p.Price,
                    MaxOccupants = p.MaxOccupants,
                    Status = p.Status,
                    Description = p.Description,
                    AvgRating = p.PropertyReviews.Any()
                        ? Math.Round((decimal)p.PropertyReviews.Average(r => r.Rate), 2)
                        : 0m,
                    ReviewCount = p.PropertyReviews.Count
                })
                .OrderByDescending(r => r.AvgRating)
                .ThenBy(r => r.Price)
                .ThenByDescending(r => r.PropertyId)
                .ToListAsync(ct);
        }

        public async Task<List<string>> GetDistrictsAsync(CancellationToken ct = default)
        {
            var raw = await _context.RentalProperties
                .AsNoTracking()
                .Select(p => p.District)
                .Distinct()
                .Take(200)
                .ToListAsync(ct);

            return raw
                .Where(d => !string.IsNullOrWhiteSpace(d))
                .Select(d => d.Trim())
                .Distinct(StringComparer.OrdinalIgnoreCase)
                .OrderBy(d => d, StringComparer.OrdinalIgnoreCase)
                .ToList();
        }

        public async Task<PagedResult<PropertyResponseDto>> GetAllForAdminAsync(
            string? status,
            string? search,
            PaginationParams paging,
            CancellationToken ct = default)
        {
            await LeaseLifecycleHelper.SyncExpiredLeasesAsync(_context, ct);

            var query = _context.RentalProperties
                .AsNoTracking()
                .AsQueryable();

            if (!string.IsNullOrWhiteSpace(status))
            {
                var trimmedStatus = status.Trim();
                query = query.Where(p => p.Status == trimmedStatus);
            }

            var adminTokens = SearchQueryHelper.Tokenize(search);
            foreach (var rawToken in adminTokens)
            {
                var token = rawToken;
                query = query.Where(p =>
                    p.Address.ToLower().Contains(token)
                    || p.District.ToLower().Contains(token)
                    || (p.Landlord.User.Fname + " " + p.Landlord.User.Lname).ToLower().Contains(token)
                    || p.Landlord.User.Fname.ToLower().Contains(token)
                    || p.Landlord.User.Lname.ToLower().Contains(token)
                    || p.Landlord.User.UserName.ToLower().Contains(token)
                    || p.Landlord.User.Email.ToLower().Contains(token));
            }

            var totalCount = await query.CountAsync(ct);
            var items = await ProjectPropertyDtos(query)
                .OrderByDescending(p => p.PropertyId)
                .Skip(paging.Skip)
                .Take(paging.PageSize)
                .ToListAsync(ct);

            await PopulateRatingsAsync(items, ct);
            return PagedResult<PropertyResponseDto>.Create(items, totalCount, paging.PageNumber, paging.PageSize);
        }

        public async Task<PagedResult<FlaggedPropertyDto>> GetFlaggedForAdminAsync(
            int minComplaints,
            string? status,
            string? district,
            string? search,
            PaginationParams pagination,
            CancellationToken ct = default)
        {
            await LeaseLifecycleHelper.SyncExpiredLeasesAsync(_context, ct);

            var threshold = Math.Max(0, minComplaints);
            List<FlaggedPropertyDto> rows;

            try
            {
                rows = await _context.Database
                    .SqlQueryRaw<FlaggedPropertyDto>(
                        @"SELECT
                            PropertyId,
                            Address,
                            District,
                            Price,
                            [Status],
                            LandlordId,
                            LandlordName,
                            LandlordUserName,
                            TotalComplaints,
                            OpenComplaints,
                            LatestComplaintAt
                          FROM [dbo].[vw_Property_Complaint_Count]")
                    .ToListAsync(ct);
            }
            catch (SqlException ex) when (ex.Number == 208)
            {
                _logger.LogWarning(
                    "View dbo.vw_Property_Complaint_Count was not found (SQL error {SqlNumber}). Falling back to EF Core complaint aggregation.",
                    ex.Number);

                rows = await _context.RentalProperties
                    .AsNoTracking()
                    .Select(rp => new FlaggedPropertyDto
                    {
                        PropertyId = rp.PropertyId,
                        Address = rp.Address,
                        District = rp.District,
                        Price = rp.Price,
                        Status = rp.Status,
                        LandlordId = rp.LandlordId,
                        LandlordName = rp.Landlord.User.Fname + " " + rp.Landlord.User.Lname,
                        LandlordUserName = rp.Landlord.User.UserName,
                        TotalComplaints = rp.RentalApplications
                            .Where(ra => ra.LeaseContract != null)
                            .SelectMany(ra => ra.LeaseContract!.Complaints)
                            .Count(),
                        OpenComplaints = rp.RentalApplications
                            .Where(ra => ra.LeaseContract != null)
                            .SelectMany(ra => ra.LeaseContract!.Complaints)
                            .Count(c => c.Status == "Open" || c.Status == "In Progress"),
                        LatestComplaintAt = rp.RentalApplications
                            .Where(ra => ra.LeaseContract != null)
                            .SelectMany(ra => ra.LeaseContract!.Complaints)
                            .Max(c => (DateTime?)c.CreatedAt)
                    })
                    .ToListAsync(ct);
            }

            IEnumerable<FlaggedPropertyDto> filtered = rows.Where(r => r.TotalComplaints >= threshold);

            if (!string.IsNullOrWhiteSpace(status))
            {
                var normalizedStatus = ValidStatuses
                    .FirstOrDefault(s => s.Equals(status.Trim(), StringComparison.OrdinalIgnoreCase));

                if (normalizedStatus == null)
                {
                    throw new BadRequestException("Invalid status filter.");
                }

                filtered = filtered.Where(r => r.Status.Equals(normalizedStatus, StringComparison.OrdinalIgnoreCase));
            }

            if (!string.IsNullOrWhiteSpace(district))
            {
                var trimmedDistrict = district.Trim();
                filtered = filtered.Where(r => r.District.Contains(trimmedDistrict, StringComparison.OrdinalIgnoreCase));
            }

            var searchTokens = SearchQueryHelper.Tokenize(search);
            if (searchTokens.Length > 0)
            {
                filtered = filtered.Where(r => searchTokens.All(token =>
                    r.Address.Contains(token, StringComparison.OrdinalIgnoreCase)
                    || r.District.Contains(token, StringComparison.OrdinalIgnoreCase)
                    || r.LandlordName.Contains(token, StringComparison.OrdinalIgnoreCase)
                    || r.LandlordUserName.Contains(token, StringComparison.OrdinalIgnoreCase)));
            }

            var ordered = filtered
                .OrderByDescending(r => r.OpenComplaints)
                .ThenByDescending(r => r.TotalComplaints)
                .ThenByDescending(r => r.LatestComplaintAt)
                .ThenByDescending(r => r.PropertyId)
                .ToList();

            var totalCount = ordered.Count;
            var paged = ordered
                .Skip(pagination.Skip)
                .Take(pagination.PageSize)
                .ToList();

            return PagedResult<FlaggedPropertyDto>.Create(paged, totalCount, pagination.PageNumber, pagination.PageSize);
        }

        public async Task<PagedResult<PropertyResponseDto>> GetLandlordPropertiesAsync(
            int landlordId,
            PaginationParams paging,
            CancellationToken ct = default)
        {
            await LeaseLifecycleHelper.SyncExpiredLeasesAsync(_context, ct);

            var query = _context.RentalProperties
                .AsNoTracking()
                .Where(p => p.LandlordId == landlordId);

            var totalCount = await query.CountAsync(ct);
            var items = await ProjectPropertyDtos(query)
                .OrderByDescending(p => p.PropertyId)
                .Skip(paging.Skip)
                .Take(paging.PageSize)
                .ToListAsync(ct);

            await PopulateRatingsAsync(items, ct);
            return PagedResult<PropertyResponseDto>.Create(items, totalCount, paging.PageNumber, paging.PageSize);
        }

        public async Task<PropertyResponseDto> GetByIdAsync(
            int id,
            int? callerUserId = null,
            string? callerRole = null,
            CancellationToken ct = default)
        {
            await LeaseLifecycleHelper.SyncExpiredLeasesAsync(_context, ct);

            var propertyQuery = _context.RentalProperties
                .AsNoTracking()
                .Where(p => p.PropertyId == id);

            var dto = await ProjectPropertyDtos(propertyQuery).FirstOrDefaultAsync(ct);

            if (dto == null)
            {
                throw new NotFoundException("Property not found.");
            }

            var isRestrictedStatus = dto.Status == "Pending Approval" || dto.Status == "Inactive";
            if (isRestrictedStatus)
            {
                var isAdmin = string.Equals(callerRole, "Admin", StringComparison.OrdinalIgnoreCase);
                var isOwner = callerUserId.HasValue && dto.LandlordId == callerUserId.Value;

                var hasTenantHistory = false;
                if (!isAdmin && !isOwner && callerUserId.HasValue)
                {
                    var uid = callerUserId.Value;
                    hasTenantHistory = await _context.RentalApplications
                        .AsNoTracking()
                        .AnyAsync(a => a.PropertyId == id && a.TenantId == uid, ct);

                    if (!hasTenantHistory)
                    {
                        hasTenantHistory = await _context.PropertyViewings
                            .AsNoTracking()
                            .AnyAsync(v => v.PropertyId == id && v.TenantId == uid, ct);
                    }
                }

                if (!isAdmin && !isOwner && !hasTenantHistory)
                {
                    throw new NotFoundException("Property not found.");
                }
            }

            await PopulateRatingsAsync(new List<PropertyResponseDto> { dto }, ct);
            return dto;
        }

        public async Task<PropertyResponseDto> CreateAsync(int landlordId, CreatePropertyDto dto, CancellationToken ct = default)
        {
            var isLandlord = await _context.Landlords
                .AsNoTracking()
                .AnyAsync(l => l.UserId == landlordId, ct);

            if (!isLandlord)
            {
                throw new ForbiddenException("Only landlords can create properties.");
            }

            string? description = null;
            if (!string.IsNullOrWhiteSpace(dto.Description))
            {
                description = dto.Description.Trim();
            }

            var property = new RentalProperty
            {
                LandlordId = landlordId,
                Address = dto.Address.Trim(),
                District = dto.District.Trim(),
                RoomsCount = dto.RoomsCount,
                BathroomsCount = dto.BathroomsCount,
                Size = dto.Size,
                Price = dto.Price,
                MaxOccupants = dto.MaxOccupants,
                Status = "Pending Approval",
                Description = description
            };

            if (dto.AmenityIds.Count > 0)
            {
                var distinctIds = dto.AmenityIds.Where(id => id > 0).Distinct().ToList();
                var amenities = await _context.Amenities
                    .Where(a => distinctIds.Contains(a.AmenityId))
                    .ToListAsync(ct);

                foreach (var amenity in amenities)
                {
                    property.Amenities.Add(amenity);
                }
            }

            _context.RentalProperties.Add(property);
            await _context.SaveChangesAsync(ct);

            _logger.LogInformation("Landlord {LandlordId} created property {PropertyId} in {District}.", landlordId, property.PropertyId, property.District);
            return await LoadProjectedPropertyByIdAsync(property.PropertyId, ct);
        }

        public async Task<PropertyResponseDto> UpdateAsync(int landlordId, int propertyId, UpdatePropertyDto dto, CancellationToken ct = default)
        {
            await LeaseLifecycleHelper.SyncExpiredLeasesAsync(_context, ct);

            var property = await _context.RentalProperties
                .Include(p => p.Amenities)
                .FirstOrDefaultAsync(p => p.PropertyId == propertyId, ct);

            if (property == null)
            {
                throw new NotFoundException("Property not found.");
            }

            if (property.LandlordId != landlordId)
            {
                throw new ForbiddenException("You can only edit your own properties.");
            }

            var activeLease = await _context.LeaseContracts
                .AsNoTracking()
                .Where(l =>
                    l.Application.PropertyId == propertyId
                    && (l.Status == "Active" || l.Status == "Pending Termination"))
                .Select(l => new
                {
                    l.LeaseId,
                    OccupantsCount = l.LeaseOccupants.Count
                })
                .FirstOrDefaultAsync(ct);

            var hasActiveLease = activeLease != null;
            var isRentedOrLeased = property.Status == "Rented" || hasActiveLease;

            var newAddress = dto.Address.Trim();
            var newDistrict = dto.District.Trim();

            if (isRentedOrLeased)
            {
                var coreSpecChanged =
                    !string.Equals(property.Address, newAddress, StringComparison.Ordinal)
                    || !string.Equals(property.District, newDistrict, StringComparison.Ordinal)
                    || property.RoomsCount != dto.RoomsCount
                    || property.BathroomsCount != dto.BathroomsCount
                    || property.Size != dto.Size
                    || property.Price != dto.Price;

                if (coreSpecChanged)
                {
                    throw new BadRequestException("Cannot modify core property specs (address, district, rooms, bathrooms, size, or price) while the property is rented or has an active lease.");
                }

                if (!property.MaxOccupants.HasValue && dto.MaxOccupants.HasValue)
                {
                    throw new BadRequestException("Cannot add a Max Occupants limit while the property is rented or has an active lease.");
                }

                if (property.MaxOccupants.HasValue
                    && dto.MaxOccupants.HasValue
                    && dto.MaxOccupants.Value < property.MaxOccupants.Value)
                {
                    throw new BadRequestException($"Cannot lower Max Occupants below {property.MaxOccupants.Value} while the property is rented or has an active lease.");
                }

                if (hasActiveLease)
                {
                    var currentCoOccupants = activeLease!.OccupantsCount;
                    var totalOccupants = 1 + currentCoOccupants;
                    if (dto.MaxOccupants.HasValue && dto.MaxOccupants.Value < totalOccupants)
                    {
                        throw new BadRequestException(
                            $"Max Occupants cannot be lower than {totalOccupants} (1 primary tenant + {currentCoOccupants} registered co-occupant(s)).");
                    }
                }
            }

            if (!string.IsNullOrWhiteSpace(dto.Status))
            {
                ApplyLandlordStatusTransition(property, dto.Status.Trim(), hasActiveLease);
            }

            await using var tx = await _context.Database.BeginTransactionAsync(ct);

            if (!isRentedOrLeased)
            {
                property.Address = newAddress;
                property.District = newDistrict;
                property.RoomsCount = dto.RoomsCount;
                property.BathroomsCount = dto.BathroomsCount;
                property.Size = dto.Size;
                property.Price = dto.Price;
            }

            property.MaxOccupants = dto.MaxOccupants;
            if (string.IsNullOrWhiteSpace(dto.Description))
            {
                property.Description = null;
            }
            else
            {
                property.Description = dto.Description.Trim();
            }

            property.Amenities.Clear();
            if (dto.AmenityIds.Count > 0)
            {
                var distinctIds = dto.AmenityIds.Where(id => id > 0).Distinct().ToList();
                var amenities = await _context.Amenities
                    .Where(a => distinctIds.Contains(a.AmenityId))
                    .ToListAsync(ct);

                foreach (var amenity in amenities)
                {
                    property.Amenities.Add(amenity);
                }
            }

            if (property.Status == "Inactive")
            {
                await ViewingLifecycleHelper.SyncElapsedViewingsAsync(_context, ct);
                await CancelScheduledViewingsForInactivePropertyAsync(property.PropertyId, null, ct);
            }

            await _context.SaveChangesAsync(ct);
            await tx.CommitAsync(ct);

            _logger.LogInformation("Landlord {LandlordId} updated property {PropertyId} (Status: {Status}).", landlordId, propertyId, property.Status);
            return await LoadProjectedPropertyByIdAsync(propertyId, ct);
        }

        public async Task<PropertyResponseDto> UpdateStatusByLandlordAsync(
            int landlordId,
            int propertyId,
            UpdatePropertyStatusDto dto,
            CancellationToken ct = default)
        {
            await LeaseLifecycleHelper.SyncExpiredLeasesAsync(_context, ct);

            var property = await _context.RentalProperties
                .FirstOrDefaultAsync(p => p.PropertyId == propertyId, ct);

            if (property == null)
            {
                throw new NotFoundException("Property not found.");
            }

            if (property.LandlordId != landlordId)
            {
                throw new ForbiddenException("You can only update status for your own properties.");
            }

            var hasActiveLease = await _context.LeaseContracts
                .AsNoTracking()
                .AnyAsync(l =>
                    l.Application.PropertyId == propertyId
                    && (l.Status == "Active" || l.Status == "Pending Termination"), ct);

            ApplyLandlordStatusTransition(property, dto.Status.Trim(), hasActiveLease);

            await using var tx = await _context.Database.BeginTransactionAsync(ct);

            if (property.Status == "Inactive")
            {
                await ViewingLifecycleHelper.SyncElapsedViewingsAsync(_context, ct);
                await CancelScheduledViewingsForInactivePropertyAsync(property.PropertyId, null, ct);
            }

            await _context.SaveChangesAsync(ct);
            await tx.CommitAsync(ct);

            _logger.LogInformation("Landlord {LandlordId} updated property {PropertyId} status to {Status}.", landlordId, propertyId, property.Status);
            return await LoadProjectedPropertyByIdAsync(propertyId, ct);
        }

        public async Task<PropertyResponseDto> UpdateAmenitiesByLandlordAsync(
            int landlordId,
            int propertyId,
            UpdatePropertyAmenitiesDto dto,
            CancellationToken ct = default)
        {
            var property = await _context.RentalProperties
                .Include(p => p.Amenities)
                .FirstOrDefaultAsync(p => p.PropertyId == propertyId, ct);

            if (property == null)
            {
                throw new NotFoundException("Property not found.");
            }

            if (property.LandlordId != landlordId)
            {
                throw new ForbiddenException("You can only update amenities for your own properties.");
            }

            var distinctIds = dto.AmenityIds.Where(id => id > 0).Distinct().ToList();
            var matchingAmenities = new List<Amenity>();
            if (distinctIds.Count > 0)
            {
                matchingAmenities = await _context.Amenities
                    .Where(a => distinctIds.Contains(a.AmenityId))
                    .ToListAsync(ct);
            }

            if (matchingAmenities.Count != distinctIds.Count)
            {
                throw new BadRequestException("One or more specified amenities do not exist.");
            }

            await using var tx = await _context.Database.BeginTransactionAsync(ct);

            property.Amenities.Clear();
            foreach (var amenity in matchingAmenities)
            {
                property.Amenities.Add(amenity);
            }

            await _context.SaveChangesAsync(ct);
            await tx.CommitAsync(ct);

            return await LoadProjectedPropertyByIdAsync(propertyId, ct);
        }

        private static void ApplyLandlordStatusTransition(RentalProperty property, string requested, bool hasActiveLease)
        {
            if (requested.Equals(property.Status, StringComparison.OrdinalIgnoreCase))
            {
                return;
            }

            if (property.Status == "Pending Approval")
            {
                throw new BadRequestException("Cannot change status while this property is pending Admin approval.");
            }

            if (property.Status == "Rented")
            {
                throw new BadRequestException("Cannot change status while this property is rented.");
            }

            if (property.Status == "Inactive")
            {
                if (hasActiveLease)
                {
                    throw new BadRequestException("Cannot change status while this property has an active lease. Contact an Admin.");
                }

                if (!requested.Equals("Pending Approval", StringComparison.OrdinalIgnoreCase))
                {
                    throw new BadRequestException("Inactive or rejected properties cannot be set to Available directly. Resubmit for Admin approval instead.");
                }

                property.Status = "Pending Approval";
                property.AdminId = null;
                return;
            }

            var normalizedRequested = LandlordAllowedStatuses
                .FirstOrDefault(s => s.Equals(requested, StringComparison.OrdinalIgnoreCase));

            if (normalizedRequested == null)
            {
                throw new BadRequestException("Landlord can only set status to: Available, Under Maintenance, or Inactive.");
            }

            if (normalizedRequested == "Available" && hasActiveLease)
            {
                throw new BadRequestException("Cannot set status to 'Available' while this property has an active lease.");
            }

            property.Status = normalizedRequested;
        }

        public async Task<PropertyResponseDto> UpdateStatusByAdminAsync(
            int adminId,
            int propertyId,
            UpdatePropertyStatusDto dto,
            CancellationToken ct = default)
        {
            await LeaseLifecycleHelper.SyncExpiredLeasesAsync(_context, ct);

            var normalizedStatus = ValidStatuses
                .FirstOrDefault(s => s.Equals(dto.Status.Trim(), StringComparison.OrdinalIgnoreCase));

            if (normalizedStatus == null)
            {
                throw new BadRequestException("Invalid status. Allowed: Pending Approval, Available, Rented, Under Maintenance, Inactive.");
            }

            await using var tx = await _context.Database.BeginTransactionAsync(ct);

            var property = await _context.RentalProperties
                .FirstOrDefaultAsync(p => p.PropertyId == propertyId, ct);

            if (property == null)
            {
                throw new NotFoundException("Property not found.");
            }

            var hasActiveLease = await _context.LeaseContracts
                .AsNoTracking()
                .AnyAsync(l =>
                    l.Application.PropertyId == propertyId
                    && (l.Status == "Active" || l.Status == "Pending Termination"), ct);

            if (normalizedStatus == "Available" && hasActiveLease)
            {
                normalizedStatus = "Rented";
            }
            else if (normalizedStatus == "Rented" && !hasActiveLease)
            {
                throw new BadRequestException("Cannot set status to 'Rented' because this property has no active lease.");
            }

            property.Status = normalizedStatus;
            property.AdminId = adminId;

            if (property.Status == "Inactive")
            {
                await ViewingLifecycleHelper.SyncElapsedViewingsAsync(_context, ct);
                await CancelScheduledViewingsForInactivePropertyAsync(property.PropertyId, null, ct);
            }

            await _context.SaveChangesAsync(ct);
            await tx.CommitAsync(ct);

            _logger.LogInformation("Admin {AdminId} updated Property {PropertyId} status to {Status}.", adminId, propertyId, normalizedStatus);
            return await LoadProjectedPropertyByIdAsync(propertyId, ct);
        }

        public async Task<PropertyResponseDto> ApproveByAdminAsync(int adminId, int propertyId, CancellationToken ct = default)
        {
            await LeaseLifecycleHelper.SyncExpiredLeasesAsync(_context, ct);

            await using var tx = await _context.Database.BeginTransactionAsync(ct);

            var property = await _context.RentalProperties
                .FirstOrDefaultAsync(p => p.PropertyId == propertyId, ct);

            if (property == null)
            {
                throw new NotFoundException("Property not found.");
            }

            if (!string.Equals(property.Status, "Pending Approval", StringComparison.OrdinalIgnoreCase))
            {
                throw new BadRequestException($"Only listings with status 'Pending Approval' can be approved (Current status: {property.Status}).");
            }

            property.Status = "Available";
            property.AdminId = adminId;

            await _context.SaveChangesAsync(ct);
            await tx.CommitAsync(ct);

            _logger.LogInformation("Admin {AdminId} approved Property {PropertyId}.", adminId, propertyId);
            return await LoadProjectedPropertyByIdAsync(propertyId, ct);
        }

        public async Task<PropertyResponseDto> RejectByAdminAsync(int adminId, int propertyId, CancellationToken ct = default)
        {
            await LeaseLifecycleHelper.SyncExpiredLeasesAsync(_context, ct);

            await using var tx = await _context.Database.BeginTransactionAsync(ct);

            var property = await _context.RentalProperties
                .FirstOrDefaultAsync(p => p.PropertyId == propertyId, ct);

            if (property == null)
            {
                throw new NotFoundException("Property not found.");
            }

            if (!string.Equals(property.Status, "Pending Approval", StringComparison.OrdinalIgnoreCase))
            {
                throw new BadRequestException($"Only listings with status 'Pending Approval' can be rejected (Current status: {property.Status}).");
            }

            property.Status = "Inactive";
            property.AdminId = adminId;

            await ViewingLifecycleHelper.SyncElapsedViewingsAsync(_context, ct);
            await CancelScheduledViewingsForInactivePropertyAsync(property.PropertyId, "Listing rejected during Admin moderation review.", ct);

            await _context.SaveChangesAsync(ct);
            await tx.CommitAsync(ct);

            _logger.LogInformation("Admin {AdminId} rejected Property {PropertyId}.", adminId, propertyId);
            return await LoadProjectedPropertyByIdAsync(propertyId, ct);
        }

        public async Task<ForceDelistResponseDto> ForceDelistByAdminAsync(
            int adminId,
            int propertyId,
            string? reason,
            CancellationToken ct = default)
        {
            await LeaseLifecycleHelper.SyncExpiredLeasesAsync(_context, ct);

            await using var tx = await _context.Database.BeginTransactionAsync(ct);

            var property = await _context.RentalProperties
                .FirstOrDefaultAsync(p => p.PropertyId == propertyId, ct);

            if (property == null)
            {
                throw new NotFoundException("Property not found.");
            }

            if (string.Equals(property.Status, "Inactive", StringComparison.OrdinalIgnoreCase))
            {
                throw new BadRequestException("This property is already inactive/delisted.");
            }

            var hasActiveLease = await _context.LeaseContracts
                .AsNoTracking()
                .AnyAsync(l =>
                    l.Application.PropertyId == propertyId
                    && (l.Status == "Active" || l.Status == "Pending Termination"), ct);

            if (hasActiveLease)
            {
                throw new BadRequestException("Cannot force-delist a property while it has an ongoing lease. Terminate the active lease first.");
            }

            property.Status = "Inactive";
            property.AdminId = adminId;

            await ViewingLifecycleHelper.SyncElapsedViewingsAsync(_context, ct);

            string? cleanReason = null;
            if (!string.IsNullOrWhiteSpace(reason))
            {
                cleanReason = reason.Trim();
            }

            string note;
            if (cleanReason != null)
            {
                note = $"Force-delisted by Admin: {cleanReason}";
            }
            else
            {
                note = "Force-delisted by Admin due to moderation/complaint review.";
            }

            var cancelledCount = await CancelScheduledViewingsForInactivePropertyAsync(property.PropertyId, note, ct);

            await _context.SaveChangesAsync(ct);
            await tx.CommitAsync(ct);

            _logger.LogWarning(
                "Admin {AdminId} force-delisted Property {PropertyId}. Reason: {Reason}. CancelledViewings: {CancelledCount}.",
                adminId,
                propertyId,
                cleanReason ?? "(none)",
                cancelledCount);

            var dto = await LoadProjectedPropertyByIdAsync(propertyId, ct);

            var message = "Property force-delisted to Inactive.";
            if (cancelledCount > 0)
            {
                message = $"Property force-delisted to Inactive and {cancelledCount} scheduled viewing(s) cancelled.";
            }

            return new ForceDelistResponseDto
            {
                Message = message,
                CancelledViewingsCount = cancelledCount,
                Property = dto
            };
        }

        private async Task<int> CancelScheduledViewingsForInactivePropertyAsync(
            int propertyId,
            string? customNote,
            CancellationToken ct)
        {
            var cancellationNote = "Automatically cancelled because the property became inactive.";
            if (!string.IsNullOrWhiteSpace(customNote))
            {
                cancellationNote = customNote;
            }

            var scheduledViewings = await _context.PropertyViewings
                .Where(v => v.PropertyId == propertyId && v.Status == "Scheduled")
                .ToListAsync(ct);

            foreach (var viewing in scheduledViewings)
            {
                viewing.Status = "Cancelled";
                if (string.IsNullOrWhiteSpace(viewing.FeedbackNotes))
                {
                    viewing.FeedbackNotes = TruncateText(cancellationNote, 500);
                }
                else if (!viewing.FeedbackNotes.Contains(cancellationNote, StringComparison.OrdinalIgnoreCase))
                {
                    var combined = $"{viewing.FeedbackNotes.Trim()} | {cancellationNote}";
                    viewing.FeedbackNotes = TruncateText(combined, 500);
                }
            }

            return scheduledViewings.Count;
        }

        public async Task DeleteAsync(int currentUserId, string currentRole, int propertyId, CancellationToken ct = default)
        {
            var isAdmin = string.Equals(currentRole, "Admin", StringComparison.OrdinalIgnoreCase);
            var isLandlord = string.Equals(currentRole, "Landlord", StringComparison.OrdinalIgnoreCase);
            if (!isAdmin && !isLandlord)
            {
                throw new ForbiddenException("Access denied.");
            }

            var property = await _context.RentalProperties
                .Include(p => p.Amenities)
                .FirstOrDefaultAsync(p => p.PropertyId == propertyId, ct);

            if (property == null)
            {
                throw new NotFoundException("Property not found.");
            }

            if (isLandlord && property.LandlordId != currentUserId)
            {
                throw new ForbiddenException("You can only delete your own properties.");
            }

            var hasDependencies = await _context.RentalApplications
                .AsNoTracking()
                .AnyAsync(a => a.PropertyId == propertyId, ct);

            if (!hasDependencies)
            {
                hasDependencies = await _context.PropertyViewings
                    .AsNoTracking()
                    .AnyAsync(v => v.PropertyId == propertyId, ct);
            }

            if (!hasDependencies)
            {
                hasDependencies = await _context.PropertyReviews
                    .AsNoTracking()
                    .AnyAsync(r => r.PropertyId == propertyId, ct);
            }

            if (hasDependencies)
            {
                throw new BadRequestException("Cannot delete this property because it has existing applications, viewings, or reviews. Set its status to 'Inactive' instead.");
            }

            property.Amenities.Clear();
            _context.RentalProperties.Remove(property);
            await _context.SaveChangesAsync(ct);

            _logger.LogInformation("User {UserId} ({Role}) deleted Property {PropertyId}.", currentUserId, currentRole, propertyId);
        }
    }
}

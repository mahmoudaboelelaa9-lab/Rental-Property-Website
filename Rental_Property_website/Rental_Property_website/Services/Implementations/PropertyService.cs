using Microsoft.EntityFrameworkCore;
using Rental_Property_website.Data;
using Rental_Property_website.DTOs.Amenities;
using Rental_Property_website.DTOs.Properties;
using Rental_Property_website.Exceptions;
using Rental_Property_website.Models;
using Rental_Property_website.Services.Interfaces;

namespace Rental_Property_website.Services.Implementations;

public class PropertyService : IPropertyService
{
    private readonly AppDbContext _context;

    private static readonly HashSet<string> ValidStatuses = new(StringComparer.OrdinalIgnoreCase)
    {
        "Pending Approval", "Available", "Rented", "Under Maintenance", "Inactive"
    };

    private static readonly HashSet<string> LandlordAllowedStatuses = new(StringComparer.OrdinalIgnoreCase)
    {
        "Available", "Under Maintenance", "Inactive"
    };

    public PropertyService(AppDbContext context)
    {
        _context = context;
    }

    private static PropertyResponseDto MapToDto(
        RentalProperty p,
        Dictionary<int, (decimal? Avg, int? Count)> ratings)
    {
        ratings.TryGetValue(p.PropertyId, out var rating);

        return new PropertyResponseDto
        {
            PropertyId = p.PropertyId,
            LandlordId = p.LandlordId,
            LandlordName = p.Landlord?.User != null
                ? $"{p.Landlord.User.Fname} {p.Landlord.User.Lname}"
                : string.Empty,
            LandlordUserName = p.Landlord?.User?.UserName ?? string.Empty,
            LandlordPhone = p.Landlord?.User?.Phone,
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
            AvgRating = rating.Avg ?? 0m,
            ReviewCount = rating.Count ?? 0,
            Amenities = p.Amenities
                .OrderBy(a => a.Name)
                .Select(a => new AmenityDto
                {
                    AmenityId = a.AmenityId,
                    Name = a.Name,
                    Description = a.Description
                })
                .ToList()
        };
    }

    public async Task<List<PropertyResponseDto>> GetAvailableAsync(PropertyFilterDto filter)
    {
        if (filter.MinPrice.HasValue && filter.MaxPrice.HasValue && filter.MinPrice.Value > filter.MaxPrice.Value)
            throw new BadRequestException("Minimum price cannot be greater than maximum price.");

        await LeaseLifecycleHelper.SyncExpiredLeasesAsync(_context);

        var query = _context.RentalProperties
            .AsNoTracking()
            .Include(p => p.Landlord).ThenInclude(l => l.User)
            .Include(p => p.Amenities)
            .Where(p => p.Status == "Available");

        if (!string.IsNullOrWhiteSpace(filter.District))
        {
            var d = filter.District.Trim().ToLower();
            query = query.Where(p => p.District.ToLower().Contains(d));
        }

        if (filter.MinPrice.HasValue)
            query = query.Where(p => p.Price >= filter.MinPrice.Value);

        if (filter.MaxPrice.HasValue)
            query = query.Where(p => p.Price <= filter.MaxPrice.Value);

        if (filter.MinRooms.HasValue)
            query = query.Where(p => p.RoomsCount >= filter.MinRooms.Value);

        if (filter.AmenityId.HasValue)
            query = query.Where(p => p.Amenities.Any(a => a.AmenityId == filter.AmenityId.Value));

        var searchTokens = SearchQueryHelper.Tokenize(filter.Search);
        foreach (var rawToken in searchTokens)
        {
            var token = rawToken;
            query = query.Where(p =>
                p.Address.ToLower().Contains(token) ||
                p.District.ToLower().Contains(token) ||
                (p.Description != null && p.Description.ToLower().Contains(token)) ||
                (p.Landlord.User.Fname + " " + p.Landlord.User.Lname).ToLower().Contains(token) ||
                p.Landlord.User.UserName.ToLower().Contains(token));
        }

        var properties = await query.OrderByDescending(p => p.PropertyId).ToListAsync();
        var ratings = await _context.VwRentalPropertyRatings
            .AsNoTracking()
            .ToDictionaryAsync(r => r.PropertyId, r => (Avg: (decimal?)r.AvgRating, Count: (int?)r.ReviewCount));

        return properties.Select(p => MapToDto(p, ratings)).ToList();
    }

    public async Task<List<PropertyResponseDto>> GetAllForAdminAsync(string? status, string? search)
    {
        await LeaseLifecycleHelper.SyncExpiredLeasesAsync(_context);

        var query = _context.RentalProperties
            .AsNoTracking()
            .Include(p => p.Landlord).ThenInclude(l => l.User)
            .Include(p => p.Amenities)
            .AsQueryable();

        if (!string.IsNullOrWhiteSpace(status))
        {
            var st = status.Trim();
            query = query.Where(p => p.Status == st);
        }

        var adminTokens = SearchQueryHelper.Tokenize(search);
        foreach (var rawToken in adminTokens)
        {
            var token = rawToken;
            query = query.Where(p =>
                p.Address.ToLower().Contains(token) ||
                p.District.ToLower().Contains(token) ||
                (p.Landlord.User.Fname + " " + p.Landlord.User.Lname).ToLower().Contains(token) ||
                p.Landlord.User.Fname.ToLower().Contains(token) ||
                p.Landlord.User.Lname.ToLower().Contains(token) ||
                p.Landlord.User.UserName.ToLower().Contains(token) ||
                p.Landlord.User.Email.ToLower().Contains(token));
        }

        var properties = await query.OrderByDescending(p => p.PropertyId).ToListAsync();
        var ratings = await _context.VwRentalPropertyRatings
            .AsNoTracking()
            .ToDictionaryAsync(r => r.PropertyId, r => (Avg: (decimal?)r.AvgRating, Count: (int?)r.ReviewCount));

        return properties.Select(p => MapToDto(p, ratings)).ToList();
    }

    public async Task<List<PropertyResponseDto>> GetLandlordPropertiesAsync(int landlordId)
    {
        await LeaseLifecycleHelper.SyncExpiredLeasesAsync(_context);

        var properties = await _context.RentalProperties
            .AsNoTracking()
            .Include(p => p.Landlord).ThenInclude(l => l.User)
            .Include(p => p.Amenities)
            .Where(p => p.LandlordId == landlordId)
            .OrderByDescending(p => p.PropertyId)
            .ToListAsync();

        var ratings = await _context.VwRentalPropertyRatings
            .AsNoTracking()
            .ToDictionaryAsync(r => r.PropertyId, r => (Avg: (decimal?)r.AvgRating, Count: (int?)r.ReviewCount));

        return properties.Select(p => MapToDto(p, ratings)).ToList();
    }

    public async Task<PropertyResponseDto> GetByIdAsync(int id)
    {
        await LeaseLifecycleHelper.SyncExpiredLeasesAsync(_context);

        var property = await _context.RentalProperties
            .AsNoTracking()
            .Include(p => p.Landlord).ThenInclude(l => l.User)
            .Include(p => p.Amenities)
            .FirstOrDefaultAsync(p => p.PropertyId == id);

        if (property == null)
            throw new NotFoundException("Property not found.");

        var ratings = await _context.VwRentalPropertyRatings
            .AsNoTracking()
            .Where(r => r.PropertyId == id)
            .ToDictionaryAsync(r => r.PropertyId, r => (Avg: (decimal?)r.AvgRating, Count: (int?)r.ReviewCount));

        return MapToDto(property, ratings);
    }

    public async Task<PropertyResponseDto> CreateAsync(int landlordId, CreatePropertyDto dto)
    {
        if (!await _context.Landlords.AnyAsync(l => l.UserId == landlordId))
            throw new ForbiddenException("Only landlords can create properties.");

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
            Description = string.IsNullOrWhiteSpace(dto.Description) ? null : dto.Description.Trim()
        };

        if (dto.AmenityIds.Count > 0)
        {
            var amenities = await _context.Amenities
                .Where(a => dto.AmenityIds.Contains(a.AmenityId))
                .ToListAsync();
            foreach (var amenity in amenities)
                property.Amenities.Add(amenity);
        }

        _context.RentalProperties.Add(property);
        await _context.SaveChangesAsync();

        var created = await _context.RentalProperties
            .AsNoTracking()
            .Include(p => p.Landlord).ThenInclude(l => l.User)
            .Include(p => p.Amenities)
            .FirstAsync(p => p.PropertyId == property.PropertyId);

        return MapToDto(created, new Dictionary<int, (decimal? Avg, int? Count)>());
    }

    public async Task<PropertyResponseDto> UpdateAsync(int landlordId, int propertyId, UpdatePropertyDto dto)
    {
        await LeaseLifecycleHelper.SyncExpiredLeasesAsync(_context);

        var property = await _context.RentalProperties
            .Include(p => p.Landlord).ThenInclude(l => l.User)
            .Include(p => p.Amenities)
            .FirstOrDefaultAsync(p => p.PropertyId == propertyId);

        if (property == null)
            throw new NotFoundException("Property not found.");

        if (property.LandlordId != landlordId)
            throw new ForbiddenException("You can only edit your own properties.");

        var activeLease = await _context.LeaseContracts
            .Include(l => l.LeaseOccupants)
            .FirstOrDefaultAsync(l =>
                l.Application.PropertyId == propertyId &&
                (l.Status == "Active" || l.Status == "Pending Termination"));

        var hasActiveLease = activeLease != null;
        var isRentedOrLeased = property.Status == "Rented" || hasActiveLease;

        var newAddress = dto.Address.Trim();
        var newDistrict = dto.District.Trim();

        if (isRentedOrLeased)
        {
            var coreSpecChanged =
                !string.Equals(property.Address, newAddress, StringComparison.Ordinal) ||
                !string.Equals(property.District, newDistrict, StringComparison.Ordinal) ||
                property.RoomsCount != dto.RoomsCount ||
                property.BathroomsCount != dto.BathroomsCount ||
                property.Size != dto.Size ||
                property.Price != dto.Price;

            if (coreSpecChanged)
                throw new BadRequestException("Cannot modify core property specs (address, district, rooms, bathrooms, size, or price) while the property is rented or has an active lease.");

            if (!property.MaxOccupants.HasValue && dto.MaxOccupants.HasValue)
                throw new BadRequestException("Cannot add a Max Occupants limit while the property is rented or has an active lease.");

            if (property.MaxOccupants.HasValue &&
                dto.MaxOccupants.HasValue &&
                dto.MaxOccupants.Value < property.MaxOccupants.Value)
            {
                throw new BadRequestException($"Cannot lower Max Occupants below {property.MaxOccupants.Value} while the property is rented or has an active lease.");
            }

            var currentOccupantsCount = activeLease?.LeaseOccupants.Count ?? 0;
            if (dto.MaxOccupants.HasValue && dto.MaxOccupants.Value < currentOccupantsCount)
                throw new BadRequestException($"Max Occupants cannot be lower than the {currentOccupantsCount} currently registered lease occupant(s).");
        }

        if (!string.IsNullOrWhiteSpace(dto.Status))
        {
            var requested = dto.Status.Trim();
            if (!requested.Equals(property.Status, StringComparison.OrdinalIgnoreCase))
            {
                if (property.Status == "Pending Approval")
                    throw new BadRequestException("Cannot change status while this property is pending Admin approval.");

                if (property.Status == "Rented")
                    throw new BadRequestException("Cannot change status while this property is rented.");

                if (property.Status == "Inactive")
                {
                    if (hasActiveLease)
                        throw new BadRequestException("Cannot change status while this property has an active lease. Contact an Admin.");

                    if (!requested.Equals("Pending Approval", StringComparison.OrdinalIgnoreCase))
                        throw new BadRequestException("Inactive or rejected properties cannot be set to Available directly. Resubmit for Admin approval instead.");

                    property.Status = "Pending Approval";
                    property.AdminId = null;
                }
                else
                {
                    var normalizedRequested = LandlordAllowedStatuses
                        .FirstOrDefault(s => s.Equals(requested, StringComparison.OrdinalIgnoreCase));

                    if (normalizedRequested == null)
                        throw new BadRequestException("Landlord can only set status to: Available, Under Maintenance, or Inactive.");

                    if (normalizedRequested == "Available" && hasActiveLease)
                        throw new BadRequestException("Cannot set status to 'Available' while this property has an active lease.");

                    property.Status = normalizedRequested;
                }
            }
        }

        await using var tx = await _context.Database.BeginTransactionAsync();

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
        property.Description = string.IsNullOrWhiteSpace(dto.Description) ? null : dto.Description.Trim();

        property.Amenities.Clear();
        if (dto.AmenityIds.Count > 0)
        {
            var amenities = await _context.Amenities
                .Where(a => dto.AmenityIds.Contains(a.AmenityId))
                .ToListAsync();
            foreach (var amenity in amenities)
                property.Amenities.Add(amenity);
        }

        if (property.Status == "Inactive")
        {
            await ViewingLifecycleHelper.SyncElapsedViewingsAsync(_context);
            await CancelScheduledViewingsForInactivePropertyAsync(property.PropertyId);
        }

        await _context.SaveChangesAsync();
        await tx.CommitAsync();

        var ratings = await _context.VwRentalPropertyRatings
            .AsNoTracking()
            .Where(r => r.PropertyId == propertyId)
            .ToDictionaryAsync(r => r.PropertyId, r => (Avg: (decimal?)r.AvgRating, Count: (int?)r.ReviewCount));

        return MapToDto(property, ratings);
    }

    public async Task<PropertyResponseDto> UpdateStatusByAdminAsync(int adminId, int propertyId, UpdatePropertyStatusDto dto)
    {
        await LeaseLifecycleHelper.SyncExpiredLeasesAsync(_context);

        var normalizedStatus = ValidStatuses
            .FirstOrDefault(s => s.Equals(dto.Status.Trim(), StringComparison.OrdinalIgnoreCase));

        if (normalizedStatus == null)
            throw new BadRequestException("Invalid status. Allowed: Pending Approval, Available, Rented, Under Maintenance, Inactive.");

        await using var tx = await _context.Database.BeginTransactionAsync();

        var property = await _context.RentalProperties
            .Include(p => p.Landlord).ThenInclude(l => l.User)
            .Include(p => p.Amenities)
            .FirstOrDefaultAsync(p => p.PropertyId == propertyId);

        if (property == null)
            throw new NotFoundException("Property not found.");

        var hasActiveLease = await _context.LeaseContracts
            .AnyAsync(l =>
                l.Application.PropertyId == propertyId &&
                (l.Status == "Active" || l.Status == "Pending Termination"));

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
            await ViewingLifecycleHelper.SyncElapsedViewingsAsync(_context);
            await CancelScheduledViewingsForInactivePropertyAsync(property.PropertyId);
        }

        await _context.SaveChangesAsync();
        await tx.CommitAsync();

        var ratings = await _context.VwRentalPropertyRatings
            .AsNoTracking()
            .Where(r => r.PropertyId == propertyId)
            .ToDictionaryAsync(r => r.PropertyId, r => (Avg: (decimal?)r.AvgRating, Count: (int?)r.ReviewCount));

        return MapToDto(property, ratings);
    }

    private async Task CancelScheduledViewingsForInactivePropertyAsync(int propertyId)
    {
        const string cancellationNote = "Automatically cancelled because the property became inactive.";

        var scheduledViewings = await _context.PropertyViewings
            .Where(v => v.PropertyId == propertyId && v.Status == "Scheduled")
            .ToListAsync();

        foreach (var viewing in scheduledViewings)
        {
            viewing.Status = "Cancelled";
            if (string.IsNullOrWhiteSpace(viewing.FeedbackNotes))
            {
                viewing.FeedbackNotes = cancellationNote;
            }
            else if (!viewing.FeedbackNotes.Contains(cancellationNote, StringComparison.OrdinalIgnoreCase))
            {
                var combined = $"{viewing.FeedbackNotes.Trim()} | {cancellationNote}";
                viewing.FeedbackNotes = combined.Length > 500 ? combined[..500] : combined;
            }
        }
    }

    public async Task DeleteAsync(int currentUserId, string currentRole, int propertyId)
    {
        var property = await _context.RentalProperties
            .Include(p => p.Amenities)
            .Include(p => p.PropertyViewings)
            .Include(p => p.RentalApplications)
            .Include(p => p.PropertyReviews)
            .FirstOrDefaultAsync(p => p.PropertyId == propertyId);

        if (property == null)
            throw new NotFoundException("Property not found.");

        if (currentRole == "Landlord" && property.LandlordId != currentUserId)
            throw new ForbiddenException("You can only delete your own properties.");

        if (property.RentalApplications.Any() || property.PropertyViewings.Any() || property.PropertyReviews.Any())
            throw new BadRequestException("Cannot delete this property because it has existing applications, viewings, or reviews. Set its status to 'Inactive' instead.");

        property.Amenities.Clear();
        _context.RentalProperties.Remove(property);
        await _context.SaveChangesAsync();
    }
}

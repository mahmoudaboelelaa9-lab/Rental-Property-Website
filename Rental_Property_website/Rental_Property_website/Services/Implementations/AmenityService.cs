using Microsoft.EntityFrameworkCore;
using Rental_Property_website.Data;
using Rental_Property_website.DTOs.Amenities;
using Rental_Property_website.DTOs.Common;
using Rental_Property_website.Exceptions;
using Rental_Property_website.Models;
using Rental_Property_website.Services.Interfaces;

namespace Rental_Property_website.Services.Implementations
{
    public class AmenityService : IAmenityService
    {
        private readonly AppDbContext _context;

        public AmenityService(AppDbContext context)
        {
            _context = context;
        }

        public async Task<List<AmenityDto>> GetAllAsync(CancellationToken ct = default)
        {
            return await _context.Amenities
                .AsNoTracking()
                .OrderBy(a => a.Name)
                .Take(200)
                .Select(a => new AmenityDto
                {
                    AmenityId = a.AmenityId,
                    Name = a.Name,
                    Description = a.Description,
                    PropertyCount = a.Properties.Count
                })
                .ToListAsync(ct);
        }

        public async Task<PagedResult<AmenityDto>> GetPagedAsync(
            string? search,
            PaginationParams pagination,
            CancellationToken ct = default)
        {
            var query = _context.Amenities
                .AsNoTracking()
                .AsQueryable();

            var tokens = SearchQueryHelper.Tokenize(search);
            foreach (var rawToken in tokens)
            {
                var token = rawToken;
                query = query.Where(a =>
                    a.Name.ToLower().Contains(token)
                    || (a.Description != null && a.Description.ToLower().Contains(token)));
            }

            var totalCount = await query.CountAsync(ct);
            var items = await query
                .OrderBy(a => a.Name)
                .Skip(pagination.Skip)
                .Take(pagination.PageSize)
                .Select(a => new AmenityDto
                {
                    AmenityId = a.AmenityId,
                    Name = a.Name,
                    Description = a.Description,
                    PropertyCount = a.Properties.Count
                })
                .ToListAsync(ct);

            return PagedResult<AmenityDto>.Create(items, totalCount, pagination.PageNumber, pagination.PageSize);
        }

        public async Task<AmenityDto> CreateAsync(CreateAmenityDto dto, CancellationToken ct = default)
        {
            var name = dto.Name.Trim();
            if (string.IsNullOrWhiteSpace(name))
            {
                throw new BadRequestException("Amenity name is required.");
            }

            var exists = await _context.Amenities
                .AnyAsync(a => a.Name.ToLower() == name.ToLower(), ct);

            if (exists)
            {
                throw new ConflictException("An amenity with this name already exists.");
            }

            string? description = null;
            if (!string.IsNullOrWhiteSpace(dto.Description))
            {
                description = dto.Description.Trim();
            }

            var amenity = new Amenity
            {
                Name = name,
                Description = description
            };

            _context.Amenities.Add(amenity);

            try
            {
                await _context.SaveChangesAsync(ct);
            }
            catch (DbUpdateException)
            {
                throw new ConflictException("An amenity with this name already exists.");
            }

            return new AmenityDto
            {
                AmenityId = amenity.AmenityId,
                Name = amenity.Name,
                Description = amenity.Description,
                PropertyCount = 0
            };
        }

        public async Task<AmenityDto> UpdateAsync(int id, CreateAmenityDto dto, CancellationToken ct = default)
        {
            var amenity = await _context.Amenities
                .FirstOrDefaultAsync(a => a.AmenityId == id, ct);

            if (amenity == null)
            {
                throw new NotFoundException("Amenity not found.");
            }

            var name = dto.Name.Trim();
            if (string.IsNullOrWhiteSpace(name))
            {
                throw new BadRequestException("Amenity name is required.");
            }

            var exists = await _context.Amenities
                .AnyAsync(a => a.AmenityId != id && a.Name.ToLower() == name.ToLower(), ct);

            if (exists)
            {
                throw new ConflictException("An amenity with this name already exists.");
            }

            string? description = null;
            if (!string.IsNullOrWhiteSpace(dto.Description))
            {
                description = dto.Description.Trim();
            }

            amenity.Name = name;
            amenity.Description = description;

            try
            {
                await _context.SaveChangesAsync(ct);
            }
            catch (DbUpdateException)
            {
                throw new ConflictException("An amenity with this name already exists.");
            }

            var propertyCount = await _context.RentalProperties
                .AsNoTracking()
                .CountAsync(p => p.Amenities.Any(a => a.AmenityId == id), ct);

            return new AmenityDto
            {
                AmenityId = amenity.AmenityId,
                Name = amenity.Name,
                Description = amenity.Description,
                PropertyCount = propertyCount
            };
        }

        public async Task DeleteAsync(int id, CancellationToken ct = default)
        {
            var amenity = await _context.Amenities
                .FirstOrDefaultAsync(a => a.AmenityId == id, ct);

            if (amenity == null)
            {
                throw new NotFoundException("Amenity not found.");
            }

            var linkedCount = await _context.RentalProperties
                .AsNoTracking()
                .CountAsync(p => p.Amenities.Any(a => a.AmenityId == id), ct);

            if (linkedCount > 0)
            {
                throw new ConflictException(
                    $"Cannot delete amenity \"{amenity.Name}\" because it is currently assigned to {linkedCount} property listing(s). Unlink it from those properties first.");
            }

            _context.Amenities.Remove(amenity);
            await _context.SaveChangesAsync(ct);
        }
    }
}

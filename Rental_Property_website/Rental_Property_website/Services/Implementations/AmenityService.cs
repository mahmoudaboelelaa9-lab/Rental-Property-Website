using Microsoft.EntityFrameworkCore;
using Rental_Property_website.Data;
using Rental_Property_website.DTOs.Amenities;
using Rental_Property_website.Exceptions;
using Rental_Property_website.Models;
using Rental_Property_website.Services.Interfaces;

namespace Rental_Property_website.Services.Implementations;

public class AmenityService : IAmenityService
{
    private readonly AppDbContext _context;

    public AmenityService(AppDbContext context)
    {
        _context = context;
    }

    public async Task<List<AmenityDto>> GetAllAsync()
    {
        return await _context.Amenities
            .AsNoTracking()
            .OrderBy(a => a.Name)
            .Select(a => new AmenityDto
            {
                AmenityId = a.AmenityId,
                Name = a.Name,
                Description = a.Description
            })
            .ToListAsync();
    }

    public async Task<AmenityDto> CreateAsync(CreateAmenityDto dto)
    {
        var name = dto.Name.Trim();
        if (string.IsNullOrWhiteSpace(name))
            throw new BadRequestException("Amenity name is required.");

        var exists = await _context.Amenities.AnyAsync(a => a.Name.ToLower() == name.ToLower());
        if (exists)
            throw new ConflictException("An amenity with this name already exists.");

        var amenity = new Amenity
        {
            Name = name,
            Description = string.IsNullOrWhiteSpace(dto.Description) ? null : dto.Description.Trim()
        };

        _context.Amenities.Add(amenity);

        try
        {
            await _context.SaveChangesAsync();
        }
        catch (DbUpdateException)
        {
            throw new ConflictException("An amenity with this name already exists.");
        }

        return new AmenityDto
        {
            AmenityId = amenity.AmenityId,
            Name = amenity.Name,
            Description = amenity.Description
        };
    }

    public async Task<AmenityDto> UpdateAsync(int id, CreateAmenityDto dto)
    {
        var amenity = await _context.Amenities.FindAsync(id);
        if (amenity == null)
            throw new NotFoundException("Amenity not found.");

        var name = dto.Name.Trim();
        if (string.IsNullOrWhiteSpace(name))
            throw new BadRequestException("Amenity name is required.");

        var exists = await _context.Amenities
            .AnyAsync(a => a.AmenityId != id && a.Name.ToLower() == name.ToLower());
        if (exists)
            throw new ConflictException("An amenity with this name already exists.");

        amenity.Name = name;
        amenity.Description = string.IsNullOrWhiteSpace(dto.Description) ? null : dto.Description.Trim();

        try
        {
            await _context.SaveChangesAsync();
        }
        catch (DbUpdateException)
        {
            throw new ConflictException("An amenity with this name already exists.");
        }

        return new AmenityDto
        {
            AmenityId = amenity.AmenityId,
            Name = amenity.Name,
            Description = amenity.Description
        };
    }

    public async Task DeleteAsync(int id)
    {
        var amenity = await _context.Amenities
            .Include(a => a.Properties)
            .FirstOrDefaultAsync(a => a.AmenityId == id);

        if (amenity == null)
            throw new NotFoundException("Amenity not found.");

        amenity.Properties.Clear();
        _context.Amenities.Remove(amenity);
        await _context.SaveChangesAsync();
    }
}

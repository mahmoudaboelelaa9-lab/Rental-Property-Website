using Microsoft.EntityFrameworkCore;
using Rental_Property_website.Data;
using Rental_Property_website.DTOs.Leases;
using Rental_Property_website.Exceptions;
using Rental_Property_website.Models;
using Rental_Property_website.Services.Interfaces;

namespace Rental_Property_website.Services.Implementations;

public class LeaseService : ILeaseService
{
    private readonly AppDbContext _context;

    private static readonly HashSet<string> ValidRelationships = new(StringComparer.OrdinalIgnoreCase)
    {
        "Spouse", "Child", "Son", "Daughter", "Sibling", "Parent"
    };

    public LeaseService(AppDbContext context)
    {
        _context = context;
    }

    public async Task<List<LeaseSummaryDto>> GetAllForAdminAsync()
    {
        await LeaseLifecycleHelper.SyncExpiredLeasesAsync(_context);

        return await _context.LeaseContracts
            .AsNoTracking()
            .OrderByDescending(l => l.LeaseId)
            .Select(l => new LeaseSummaryDto
            {
                LeaseId = l.LeaseId,
                ApplicationId = l.ApplicationId,
                StartDate = l.StartDate,
                EndDate = l.EndDate,
                SecurityDeposit = l.SecurityDeposit,
                TermsAndConditions = l.TermsAndConditions,
                Status = l.Status,
                MonthlyRent = l.Application.MonthlyRent,
                TenantName = l.Application.Tenant.User.Fname + " " + l.Application.Tenant.User.Lname,
                LandlordName = l.Application.Property.Landlord.User.Fname + " " + l.Application.Property.Landlord.User.Lname,
                PropertyAddress = l.Application.Property.Address,
                PropertyDistrict = l.Application.Property.District,
                OccupantsCount = l.LeaseOccupants.Count
            })
            .ToListAsync();
    }

    public async Task<List<LeaseSummaryDto>> GetMyLeasesAsync(int userId)
    {
        await LeaseLifecycleHelper.SyncExpiredLeasesAsync(_context);

        return await _context.LeaseContracts
            .AsNoTracking()
            .Where(l => l.Application.TenantId == userId || l.Application.Property.LandlordId == userId)
            .OrderByDescending(l => l.LeaseId)
            .Select(l => new LeaseSummaryDto
            {
                LeaseId = l.LeaseId,
                ApplicationId = l.ApplicationId,
                StartDate = l.StartDate,
                EndDate = l.EndDate,
                SecurityDeposit = l.SecurityDeposit,
                TermsAndConditions = l.TermsAndConditions,
                Status = l.Status,
                MonthlyRent = l.Application.MonthlyRent,
                TenantName = l.Application.Tenant.User.Fname + " " + l.Application.Tenant.User.Lname,
                LandlordName = l.Application.Property.Landlord.User.Fname + " " + l.Application.Property.Landlord.User.Lname,
                PropertyAddress = l.Application.Property.Address,
                PropertyDistrict = l.Application.Property.District,
                OccupantsCount = l.LeaseOccupants.Count
            })
            .ToListAsync();
    }

    public async Task<LeaseDetailDto> GetByIdAsync(int currentUserId, string currentRole, int leaseId)
    {
        await LeaseLifecycleHelper.SyncExpiredLeasesAsync(_context);

        var lease = await _context.LeaseContracts
            .AsNoTracking()
            .Where(l => l.LeaseId == leaseId)
            .Select(l => new LeaseDetailDto
            {
                LeaseId = l.LeaseId,
                ApplicationId = l.ApplicationId,
                StartDate = l.StartDate,
                EndDate = l.EndDate,
                SecurityDeposit = l.SecurityDeposit,
                TermsAndConditions = l.TermsAndConditions,
                Status = l.Status,
                MonthlyRent = l.Application.MonthlyRent,
                TenantId = l.Application.TenantId,
                TenantName = l.Application.Tenant.User.Fname + " " + l.Application.Tenant.User.Lname,
                Property = new LeasePropertyDto
                {
                    PropertyId = l.Application.Property.PropertyId,
                    LandlordId = l.Application.Property.LandlordId,
                    LandlordName = l.Application.Property.Landlord.User.Fname + " " + l.Application.Property.Landlord.User.Lname,
                    Address = l.Application.Property.Address,
                    District = l.Application.Property.District,
                    MaxOccupants = l.Application.Property.MaxOccupants
                },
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
            .FirstOrDefaultAsync();

        if (lease == null)
            throw new NotFoundException("Lease contract not found.");

        var isParty = lease.TenantId == currentUserId || lease.Property.LandlordId == currentUserId;
        var isAdmin = string.Equals(currentRole, "Admin", StringComparison.OrdinalIgnoreCase);

        if (!isParty && !isAdmin)
            throw new ForbiddenException("Access denied. You can only view your own lease contracts.");

        return lease;
    }

    public async Task<UpdateLeaseResponseDto> UpdateByAdminAsync(int adminId, int leaseId, UpdateLeaseDto dto)
    {
        if (!await _context.Admins.AnyAsync(a => a.UserId == adminId))
            throw new ForbiddenException("Access denied. Only admins can update lease contract details.");

        await LeaseLifecycleHelper.SyncExpiredLeasesAsync(_context);

        var lease = await _context.LeaseContracts.FirstOrDefaultAsync(l => l.LeaseId == leaseId);
        if (lease == null)
            throw new NotFoundException("Lease contract not found.");

        if (lease.Status != "Active")
            throw new BadRequestException($"Only active leases can be updated (Current status: {lease.Status}).");

        var newStartDate = dto.StartDate ?? lease.StartDate;
        if (!dto.EndDate.HasValue || dto.EndDate.Value <= newStartDate)
            throw new BadRequestException("End date must be after start date.");

        var today = DateOnly.FromDateTime(DateTime.Today);
        if (dto.EndDate.Value < today)
            throw new BadRequestException("End date cannot be in the past for an active lease. Use Terminate Lease to end it early.");

        if (dto.SecurityDeposit < 0 || dto.SecurityDeposit > 100000000m)
            throw new BadRequestException("Security deposit must be between 0 and 100,000,000 EGP.");

        var cleanedTerms = string.IsNullOrWhiteSpace(dto.TermsAndConditions)
            ? null
            : dto.TermsAndConditions.Trim();

        if (cleanedTerms != null && cleanedTerms.Length > 1000)
            throw new BadRequestException("Terms and conditions cannot exceed 1000 characters.");

        lease.StartDate = newStartDate;
        lease.EndDate = dto.EndDate.Value;
        lease.SecurityDeposit = dto.SecurityDeposit;
        lease.TermsAndConditions = cleanedTerms;

        await _context.SaveChangesAsync();

        return new UpdateLeaseResponseDto
        {
            Message = "Lease contract updated successfully.",
            LeaseId = lease.LeaseId,
            StartDate = lease.StartDate,
            EndDate = lease.EndDate,
            SecurityDeposit = lease.SecurityDeposit,
            TermsAndConditions = lease.TermsAndConditions,
            Status = lease.Status
        };
    }

    public async Task<LeaseOccupantDto> AddOccupantAsync(
        int currentUserId,
        string currentRole,
        int leaseId,
        AddOccupantDto dto)
    {
        if (string.IsNullOrWhiteSpace(dto.Fname) || string.IsNullOrWhiteSpace(dto.Lname))
            throw new BadRequestException("First name and last name are required.");

        if (dto.Fname.Trim().Length > 50 || dto.Lname.Trim().Length > 50)
            throw new BadRequestException("First name and last name cannot exceed 50 characters.");

        string? normalizedRelationship = null;
        if (!string.IsNullOrWhiteSpace(dto.Relationship))
        {
            var trimmedRel = dto.Relationship.Trim();
            normalizedRelationship = ValidRelationships
                .FirstOrDefault(r => r.Equals(trimmedRel, StringComparison.OrdinalIgnoreCase));

            if (normalizedRelationship == null)
                throw new BadRequestException("Invalid relationship. Allowed values: Spouse, Child, Son, Daughter, Sibling, Parent.");
        }

        if (dto.DateOfBirth.HasValue && dto.DateOfBirth.Value > DateOnly.FromDateTime(DateTime.Today))
            throw new BadRequestException("Date of birth cannot be in the future.");

        await LeaseLifecycleHelper.SyncExpiredLeasesAsync(_context);

        var lease = await _context.LeaseContracts
            .Include(l => l.Application)
                .ThenInclude(a => a.Property)
            .FirstOrDefaultAsync(l => l.LeaseId == leaseId);

        if (lease == null)
            throw new NotFoundException("Lease contract not found.");

        var isAdmin = string.Equals(currentRole, "Admin", StringComparison.OrdinalIgnoreCase)
                      && await _context.Admins.AnyAsync(a => a.UserId == currentUserId);
        var isLandlordOwner = lease.Application.Property.LandlordId == currentUserId
                              && await _context.Landlords.AnyAsync(l => l.UserId == currentUserId);

        if (!isLandlordOwner && !isAdmin)
            throw new ForbiddenException("Access denied. Only the property landlord or an admin can add occupants to this lease.");

        if (lease.Status != "Active")
            throw new BadRequestException("Cannot add occupants to an inactive lease contract.");

        var maxOccupants = lease.Application.Property.MaxOccupants;
        const int maxAttempts = 3;

        for (var attempt = 1; attempt <= maxAttempts; attempt++)
        {
            var currentOccupants = await _context.LeaseOccupants
                .AsNoTracking()
                .Where(o => o.LeaseId == leaseId)
                .Select(o => o.OccupantNo)
                .ToListAsync();

            if (maxOccupants.HasValue && currentOccupants.Count >= maxOccupants.Value)
                throw new BadRequestException("Maximum number of occupants for this property has been reached.");

            var nextOccupantNo = currentOccupants.Count > 0 ? currentOccupants.Max() + 1 : 1;

            var occupant = new LeaseOccupant
            {
                LeaseId = leaseId,
                OccupantNo = nextOccupantNo,
                Fname = dto.Fname.Trim(),
                Lname = dto.Lname.Trim(),
                Relationship = normalizedRelationship,
                DateOfBirth = dto.DateOfBirth
            };

            _context.LeaseOccupants.Add(occupant);

            try
            {
                await _context.SaveChangesAsync();

                return new LeaseOccupantDto
                {
                    OccupantNo = occupant.OccupantNo,
                    Fname = occupant.Fname,
                    Lname = occupant.Lname,
                    FullName = $"{occupant.Fname} {occupant.Lname}",
                    Relationship = occupant.Relationship,
                    DateOfBirth = occupant.DateOfBirth
                };
            }
            catch (DbUpdateException)
            {
                _context.Entry(occupant).State = EntityState.Detached;
                if (attempt == maxAttempts)
                    throw new ConflictException("Could not add occupant due to a concurrent update. Please try again.");
            }
        }

        throw new ConflictException("Could not add occupant. Please try again.");
    }

    public async Task RemoveOccupantAsync(int currentUserId, string currentRole, int leaseId, int occupantNo)
    {
        await LeaseLifecycleHelper.SyncExpiredLeasesAsync(_context);

        var lease = await _context.LeaseContracts
            .Include(l => l.Application)
                .ThenInclude(a => a.Property)
            .FirstOrDefaultAsync(l => l.LeaseId == leaseId);

        if (lease == null)
            throw new NotFoundException("Lease contract not found.");

        var isAdmin = string.Equals(currentRole, "Admin", StringComparison.OrdinalIgnoreCase)
                      && await _context.Admins.AnyAsync(a => a.UserId == currentUserId);
        var isLandlordOwner = lease.Application.Property.LandlordId == currentUserId
                              && await _context.Landlords.AnyAsync(l => l.UserId == currentUserId);

        if (!isLandlordOwner && !isAdmin)
            throw new ForbiddenException("Access denied. Only the property landlord or an admin can remove occupants from this lease.");

        if (lease.Status != "Active")
            throw new BadRequestException("Cannot remove occupants from an inactive lease contract.");

        var occupant = await _context.LeaseOccupants
            .FirstOrDefaultAsync(o => o.LeaseId == leaseId && o.OccupantNo == occupantNo);

        if (occupant == null)
            throw new NotFoundException("Occupant not found.");

        _context.LeaseOccupants.Remove(occupant);
        await _context.SaveChangesAsync();
    }

    public async Task<TerminateLeaseResponseDto> TerminateAsync(int currentUserId, string currentRole, int leaseId)
    {
        await LeaseLifecycleHelper.SyncExpiredLeasesAsync(_context);

        var lease = await _context.LeaseContracts
            .Include(l => l.Application)
                .ThenInclude(a => a.Property)
            .FirstOrDefaultAsync(l => l.LeaseId == leaseId);

        if (lease == null)
            throw new NotFoundException("Lease contract not found.");

        var isAdmin = string.Equals(currentRole, "Admin", StringComparison.OrdinalIgnoreCase)
                      && await _context.Admins.AnyAsync(a => a.UserId == currentUserId);
        var isLandlordOwner = lease.Application.Property.LandlordId == currentUserId
                              && await _context.Landlords.AnyAsync(l => l.UserId == currentUserId);

        if (!isLandlordOwner && !isAdmin)
            throw new ForbiddenException("Access denied. Only the property landlord or an admin can terminate this lease.");

        if (lease.Status != "Active")
            throw new BadRequestException($"Only active leases can be terminated (Current status: {lease.Status}).");

        lease.Status = "Terminated";

        var property = lease.Application.Property;
        var hasOtherActiveLease = await _context.LeaseContracts.AnyAsync(l =>
            l.LeaseId != leaseId &&
            l.Application.PropertyId == property.PropertyId &&
            l.Status == "Active");

        if (property.Status == "Rented" && !hasOtherActiveLease)
            property.Status = "Available";

        await _context.SaveChangesAsync();

        return new TerminateLeaseResponseDto
        {
            Message = property.Status == "Available"
                ? "Lease terminated and property is now Available."
                : $"Lease terminated. Property status remains \"{property.Status}\".",
            LeaseId = lease.LeaseId,
            Status = lease.Status,
            PropertyStatus = property.Status
        };
    }
}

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

    private static readonly HashSet<string> ValidLeaseStatuses = new(StringComparer.OrdinalIgnoreCase)
    {
        "Active", "Pending Termination", "Expired", "Terminated", "Renewed"
    };

    private static readonly HashSet<string> ValidRelationships = new(StringComparer.OrdinalIgnoreCase)
    {
        "Spouse", "Child", "Son", "Daughter", "Sibling", "Parent"
    };

    public LeaseService(AppDbContext context)
    {
        _context = context;
    }

    private static bool IsOngoingStatus(string status) =>
        status == "Active" || status == "Pending Termination";

    private static string? NormalizeStatusFilter(string? status)
    {
        if (string.IsNullOrWhiteSpace(status))
            return null;

        var trimmed = status.Trim();
        var normalized = ValidLeaseStatuses
            .FirstOrDefault(s => s.Equals(trimmed, StringComparison.OrdinalIgnoreCase));

        if (normalized == null)
            throw new BadRequestException("Invalid lease status. Allowed: Active, Pending Termination, Expired, Terminated, Renewed.");

        return normalized;
    }

    private async Task<LeaseDetailDto> LoadLeaseDetailOrThrowAsync(int leaseId)
    {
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
                    Status = l.Application.Property.Status,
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

        return lease;
    }

    public async Task<List<LeaseSummaryDto>> GetAllForAdminAsync(string? status = null)
    {
        await LeaseLifecycleHelper.SyncExpiredLeasesAsync(_context);

        var normalizedStatus = NormalizeStatusFilter(status);

        var query = _context.LeaseContracts.AsNoTracking().AsQueryable();
        if (normalizedStatus != null)
            query = query.Where(l => l.Status == normalizedStatus);

        return await query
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

    public async Task<List<LeaseSummaryDto>> GetMyLeasesAsync(int userId, string? status = null)
    {
        await LeaseLifecycleHelper.SyncExpiredLeasesAsync(_context);

        var normalizedStatus = NormalizeStatusFilter(status);

        var query = _context.LeaseContracts
            .AsNoTracking()
            .Where(l => l.Application.TenantId == userId || l.Application.Property.LandlordId == userId);

        if (normalizedStatus != null)
            query = query.Where(l => l.Status == normalizedStatus);

        return await query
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

        var lease = await LoadLeaseDetailOrThrowAsync(leaseId);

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

        if (!IsOngoingStatus(lease.Status))
            throw new BadRequestException($"Only active or pending-termination leases can be updated (Current status: {lease.Status}).");

        var newStartDate = dto.StartDate ?? lease.StartDate;
        if (!dto.EndDate.HasValue || dto.EndDate.Value <= newStartDate)
            throw new BadRequestException("End date must be after start date.");

        var today = DateOnly.FromDateTime(DateTime.Today);
        if (dto.EndDate.Value < today)
            throw new BadRequestException("End date cannot be in the past for an ongoing lease. Use Terminate Lease to end it early.");

        if (dto.SecurityDeposit < 0m || dto.SecurityDeposit > 1000000m)
            throw new BadRequestException("Security deposit must be between 0 and 1,000,000 EGP.");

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

        if (!IsOngoingStatus(lease.Status))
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

        if (!IsOngoingStatus(lease.Status))
            throw new BadRequestException("Cannot remove occupants from an inactive lease contract.");

        var occupant = await _context.LeaseOccupants
            .FirstOrDefaultAsync(o => o.LeaseId == leaseId && o.OccupantNo == occupantNo);

        if (occupant == null)
            throw new NotFoundException("Occupant not found.");

        _context.LeaseOccupants.Remove(occupant);
        await _context.SaveChangesAsync();
    }

    public async Task<LeaseDetailDto> RequestTerminationAsync(int landlordId, int leaseId)
    {
        if (!await _context.Landlords.AnyAsync(l => l.UserId == landlordId))
            throw new ForbiddenException("Access denied. Only landlords can request lease termination.");

        await LeaseLifecycleHelper.SyncExpiredLeasesAsync(_context);

        var lease = await _context.LeaseContracts
            .Include(l => l.Application)
                .ThenInclude(a => a.Property)
            .FirstOrDefaultAsync(l => l.LeaseId == leaseId);

        if (lease == null)
            throw new NotFoundException("Lease contract not found.");

        if (lease.Application.Property.LandlordId != landlordId)
            throw new ForbiddenException("Access denied. You can only request termination for leases on your own properties.");

        if (lease.Status == "Pending Termination")
            throw new ConflictException("A termination request is already pending Admin approval for this lease.");

        if (lease.Status != "Active")
            throw new BadRequestException($"Only active leases can request termination (Current status: {lease.Status}).");

        lease.Status = "Pending Termination";
        await _context.SaveChangesAsync();

        return await LoadLeaseDetailOrThrowAsync(leaseId);
    }

    public async Task<LeaseDetailDto> CancelTerminationRequestAsync(int landlordId, int leaseId)
    {
        if (!await _context.Landlords.AnyAsync(l => l.UserId == landlordId))
            throw new ForbiddenException("Access denied. Only landlords can cancel a termination request.");

        await LeaseLifecycleHelper.SyncExpiredLeasesAsync(_context);

        var lease = await _context.LeaseContracts
            .Include(l => l.Application)
                .ThenInclude(a => a.Property)
            .FirstOrDefaultAsync(l => l.LeaseId == leaseId);

        if (lease == null)
            throw new NotFoundException("Lease contract not found.");

        if (lease.Application.Property.LandlordId != landlordId)
            throw new ForbiddenException("Access denied. You can only manage termination requests for your own properties.");

        if (lease.Status != "Pending Termination")
            throw new BadRequestException($"Only leases with status 'Pending Termination' can cancel a termination request (Current status: {lease.Status}).");

        lease.Status = "Active";
        await _context.SaveChangesAsync();

        return await LoadLeaseDetailOrThrowAsync(leaseId);
    }

    public async Task<LeaseDetailDto> ApproveTerminationAsync(int adminId, int leaseId)
    {
        if (!await _context.Admins.AnyAsync(a => a.UserId == adminId))
            throw new ForbiddenException("Access denied. Only admins can approve lease termination requests.");

        await LeaseLifecycleHelper.SyncExpiredLeasesAsync(_context);

        await using var tx = await _context.Database.BeginTransactionAsync();

        var lease = await _context.LeaseContracts
            .Include(l => l.Application)
                .ThenInclude(a => a.Property)
            .FirstOrDefaultAsync(l => l.LeaseId == leaseId);

        if (lease == null)
            throw new NotFoundException("Lease contract not found.");

        if (lease.Status != "Pending Termination")
            throw new BadRequestException($"Only leases with status 'Pending Termination' can be approved for termination (Current status: {lease.Status}).");

        await TerminateAndReleasePropertyAsync(lease);
        await _context.SaveChangesAsync();
        await tx.CommitAsync();

        return await LoadLeaseDetailOrThrowAsync(leaseId);
    }

    public async Task<LeaseDetailDto> RejectTerminationAsync(int adminId, int leaseId)
    {
        if (!await _context.Admins.AnyAsync(a => a.UserId == adminId))
            throw new ForbiddenException("Access denied. Only admins can reject lease termination requests.");

        await LeaseLifecycleHelper.SyncExpiredLeasesAsync(_context);

        var lease = await _context.LeaseContracts
            .Include(l => l.Application)
                .ThenInclude(a => a.Property)
            .FirstOrDefaultAsync(l => l.LeaseId == leaseId);

        if (lease == null)
            throw new NotFoundException("Lease contract not found.");

        if (lease.Status != "Pending Termination")
            throw new BadRequestException($"Only leases with status 'Pending Termination' can be rejected (Current status: {lease.Status}).");

        lease.Status = "Active";
        await _context.SaveChangesAsync();

        return await LoadLeaseDetailOrThrowAsync(leaseId);
    }

    public async Task<LeaseDetailDto> TerminateByAdminAsync(int adminId, int leaseId)
    {
        if (!await _context.Admins.AnyAsync(a => a.UserId == adminId))
            throw new ForbiddenException("Access denied. Only admins can directly terminate a lease.");

        await LeaseLifecycleHelper.SyncExpiredLeasesAsync(_context);

        await using var tx = await _context.Database.BeginTransactionAsync();

        var lease = await _context.LeaseContracts
            .Include(l => l.Application)
                .ThenInclude(a => a.Property)
            .FirstOrDefaultAsync(l => l.LeaseId == leaseId);

        if (lease == null)
            throw new NotFoundException("Lease contract not found.");

        if (!IsOngoingStatus(lease.Status))
            throw new BadRequestException($"Only active or pending-termination leases can be terminated (Current status: {lease.Status}).");

        await TerminateAndReleasePropertyAsync(lease);
        await _context.SaveChangesAsync();
        await tx.CommitAsync();

        return await LoadLeaseDetailOrThrowAsync(leaseId);
    }

    private async Task TerminateAndReleasePropertyAsync(LeaseContract lease)
    {
        lease.Status = "Terminated";

        var property = lease.Application.Property;
        var hasOtherOngoingLease = await _context.LeaseContracts.AnyAsync(l =>
            l.LeaseId != lease.LeaseId &&
            l.Application.PropertyId == property.PropertyId &&
            (l.Status == "Active" || l.Status == "Pending Termination"));

        if (property.Status == "Rented" && !hasOtherOngoingLease)
            property.Status = "Available";
    }
}

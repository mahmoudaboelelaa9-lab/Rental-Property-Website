using System.Data;
using Microsoft.Data.SqlClient;
using Microsoft.EntityFrameworkCore;
using Rental_Property_website.Data;
using Rental_Property_website.DTOs.Applications;
using Rental_Property_website.Exceptions;
using Rental_Property_website.Models;
using Rental_Property_website.Services.Interfaces;

namespace Rental_Property_website.Services.Implementations;

public class ApplicationService : IApplicationService
{
    private readonly AppDbContext _context;

    private static readonly HashSet<string> ValidLandlordFilterStatuses = new(StringComparer.OrdinalIgnoreCase)
    {
        "Pending", "Approved", "Rejected"
    };

    public ApplicationService(AppDbContext context)
    {
        _context = context;
    }

    public async Task<ApplicationResponseDto> CreateAsync(int tenantId, CreateApplicationDto dto, CancellationToken ct = default)
    {
        if (dto.PropertyId <= 0)
            throw new BadRequestException("Invalid PropertyId.");

        if (!await _context.Tenants.AnyAsync(t => t.UserId == tenantId, ct))
            throw new ForbiddenException("Access denied. Only tenants can submit rental applications.");

        await LeaseLifecycleHelper.SyncExpiredLeasesAsync(_context, ct);

        var property = await _context.RentalProperties
            .FirstOrDefaultAsync(p => p.PropertyId == dto.PropertyId, ct);
        if (property == null)
            throw new NotFoundException("Property not found.");

        if (property.LandlordId == tenantId)
            throw new BadRequestException("You cannot apply to rent your own property.");

        if (property.Status != "Available")
            throw new BadRequestException("This property is not currently available for rent.");

        var finalRent = dto.MonthlyRent ?? property.Price;
        if (finalRent < 1m || finalRent > 1000000m)
            throw new BadRequestException("Monthly rent must be between 1 and 1,000,000 EGP.");

        var today = AppClock.LocalToday;
        if (dto.MoveInDate.HasValue && dto.MoveInDate.Value < today)
            throw new BadRequestException("Move-in date cannot be in the past.");

        var cleanedNotes = string.IsNullOrWhiteSpace(dto.Notes) ? null : dto.Notes.Trim();
        if (cleanedNotes != null && cleanedNotes.Length > 500)
            throw new BadRequestException("Notes cannot exceed 500 characters.");

        var alreadyApplied = await _context.RentalApplications.AnyAsync(a =>
            a.TenantId == tenantId &&
            a.PropertyId == dto.PropertyId &&
            (a.Status == "Pending" ||
             (a.Status == "Approved" && (a.LeaseContract == null || a.LeaseContract.Status == "Active" || a.LeaseContract.Status == "Pending Termination"))), ct);

        if (alreadyApplied)
            throw new BadRequestException("You already have a pending application or active lease for this property.");

        var application = new RentalApplication
        {
            TenantId = tenantId,
            PropertyId = dto.PropertyId,
            ApplicationDate = today,
            MoveInDate = dto.MoveInDate,
            MonthlyRent = finalRent,
            Status = "Pending",
            Notes = cleanedNotes
        };

        _context.RentalApplications.Add(application);
        await _context.SaveChangesAsync(ct);

        var tenantName = await _context.Users
            .AsNoTracking()
            .Where(u => u.UserId == tenantId)
            .Select(u => u.Fname + " " + u.Lname)
            .FirstAsync(ct);

        return new ApplicationResponseDto
        {
            ApplicationId = application.ApplicationId,
            TenantId = application.TenantId,
            TenantName = tenantName,
            PropertyId = application.PropertyId,
            PropertyAddress = property.Address,
            PropertyDistrict = property.District,
            ApplicationDate = application.ApplicationDate,
            MoveInDate = application.MoveInDate,
            MonthlyRent = application.MonthlyRent,
            Status = application.Status,
            Notes = application.Notes,
            LeaseId = null
        };
    }

    public async Task<List<ApplicationResponseDto>> GetMyTenantApplicationsAsync(int tenantId, CancellationToken ct = default)
    {
        if (!await _context.Tenants.AnyAsync(t => t.UserId == tenantId, ct))
            throw new ForbiddenException("Access denied. Only tenants can view tenant applications.");

        return await _context.RentalApplications
            .AsNoTracking()
            .Where(a => a.TenantId == tenantId)
            .OrderByDescending(a => a.ApplicationId)
            .Select(a => new ApplicationResponseDto
            {
                ApplicationId = a.ApplicationId,
                TenantId = a.TenantId,
                TenantName = a.Tenant.User.Fname + " " + a.Tenant.User.Lname,
                PropertyId = a.PropertyId,
                PropertyAddress = a.Property.Address,
                PropertyDistrict = a.Property.District,
                ApplicationDate = a.ApplicationDate,
                MoveInDate = a.MoveInDate,
                MonthlyRent = a.MonthlyRent,
                Status = a.Status,
                Notes = a.Notes,
                LeaseId = a.LeaseContract != null ? (int?)a.LeaseContract.LeaseId : null
            })
            .ToListAsync(ct);
    }

    public async Task<List<ApplicationResponseDto>> GetMyLandlordApplicationsAsync(
        int landlordId,
        string? status = null,
        int? propertyId = null,
        CancellationToken ct = default)
    {
        if (!await _context.Landlords.AnyAsync(l => l.UserId == landlordId, ct))
            throw new ForbiddenException("Access denied. Only landlords can view incoming property applications.");

        string? normalizedStatus = null;
        if (!string.IsNullOrWhiteSpace(status))
        {
            normalizedStatus = ValidLandlordFilterStatuses
                .FirstOrDefault(s => s.Equals(status.Trim(), StringComparison.OrdinalIgnoreCase));

            if (normalizedStatus == null)
                throw new BadRequestException("Invalid status filter. Allowed: Pending, Approved, Rejected.");
        }

        if (propertyId.HasValue)
        {
            var ownerId = await _context.RentalProperties
                .AsNoTracking()
                .Where(p => p.PropertyId == propertyId.Value)
                .Select(p => (int?)p.LandlordId)
                .FirstOrDefaultAsync(ct);

            if (ownerId == null)
                throw new NotFoundException("Property not found.");

            if (ownerId.Value != landlordId)
                throw new ForbiddenException("Access denied. You can only filter applications for your own properties.");
        }

        var query = _context.RentalApplications
            .AsNoTracking()
            .Where(a => a.Property.LandlordId == landlordId && a.Status != "Withdrawn");

        if (normalizedStatus != null)
            query = query.Where(a => a.Status == normalizedStatus);

        if (propertyId.HasValue)
            query = query.Where(a => a.PropertyId == propertyId.Value);

        var items = await query
            .OrderByDescending(a => a.ApplicationId)
            .Select(a => new ApplicationResponseDto
            {
                ApplicationId = a.ApplicationId,
                TenantId = a.TenantId,
                TenantName = a.Tenant.User.Fname + " " + a.Tenant.User.Lname,
                PropertyId = a.PropertyId,
                PropertyAddress = a.Property.Address,
                PropertyDistrict = a.Property.District,
                ApplicationDate = a.ApplicationDate,
                MoveInDate = a.MoveInDate,
                MonthlyRent = a.MonthlyRent,
                Status = a.Status,
                Notes = a.Notes,
                LeaseId = a.LeaseContract != null ? (int?)a.LeaseContract.LeaseId : null
            })
            .ToListAsync(ct);

        var tenantIds = items.Select(i => i.TenantId).Distinct().ToList();
        if (tenantIds.Count > 0)
        {
            var ratingsMap = await _context.VwTenantRatings
                .AsNoTracking()
                .Where(r => tenantIds.Contains(r.TenantId))
                .ToDictionaryAsync(
                    r => r.TenantId,
                    r => (Avg: r.AvgRating, Count: r.ReviewCount ?? 0),
                    ct);

            foreach (var item in items)
            {
                if (ratingsMap.TryGetValue(item.TenantId, out var rating))
                {
                    item.TenantAvgRating = rating.Avg ?? 0m;
                    item.TenantReviewCount = rating.Count;
                }
            }
        }

        return items;
    }

    public async Task<DecideApplicationResponseDto> DecideAsync(
        int landlordId,
        int applicationId,
        DecideApplicationDto dto,
        CancellationToken ct = default)
    {
        if (!await _context.Landlords.AnyAsync(l => l.UserId == landlordId, ct))
            throw new ForbiddenException("Access denied. Only landlords can decide on applications.");

        await LeaseLifecycleHelper.SyncExpiredLeasesAsync(_context, ct);

        var application = await _context.RentalApplications
            .Include(a => a.Property)
            .Include(a => a.LeaseContract)
            .FirstOrDefaultAsync(a => a.ApplicationId == applicationId, ct);

        if (application == null)
            throw new NotFoundException("Application not found.");

        if (application.Property.LandlordId != landlordId)
            throw new ForbiddenException("Access denied. You can only manage applications for your own properties.");

        if (application.Status != "Pending")
            throw new BadRequestException($"Application has already been processed (Current status: {application.Status}).");

        var cleanedNotes = string.IsNullOrWhiteSpace(dto.Notes) ? null : dto.Notes.Trim();
        if (cleanedNotes != null && cleanedNotes.Length > 500)
            throw new BadRequestException("Notes cannot exceed 500 characters.");

        if (!dto.IsApproved)
        {
            application.Status = "Rejected";
            if (cleanedNotes != null)
                application.Notes = cleanedNotes;

            await _context.SaveChangesAsync(ct);
            return new DecideApplicationResponseDto
            {
                Message = "Application rejected.",
                ApplicationId = application.ApplicationId,
                Status = application.Status,
                Notes = application.Notes
            };
        }

        var startDate = dto.StartDate ?? application.MoveInDate ?? AppClock.LocalToday;
        if (dto.EndDate == null || dto.EndDate.Value <= startDate)
            throw new BadRequestException("End date must be after start date.");

        var deposit = dto.SecurityDeposit ?? 0m;
        if (deposit < 0m || deposit > 1000000m)
            throw new BadRequestException("Security deposit must be between 0 and 1,000,000 EGP.");

        var cleanedTerms = string.IsNullOrWhiteSpace(dto.TermsAndConditions)
            ? null
            : dto.TermsAndConditions.Trim();

        if (cleanedTerms != null && cleanedTerms.Length > 1000)
            throw new BadRequestException("Terms and conditions cannot exceed 1000 characters.");

        await ViewingLifecycleHelper.SyncElapsedViewingsAsync(_context, ct);

        var scheduledViewingsCount = await _context.PropertyViewings
            .AsNoTracking()
            .CountAsync(v => v.PropertyId == application.PropertyId && v.Status == "Scheduled", ct);

        var leaseIdParam = new SqlParameter("@Lease_ID", SqlDbType.Int)
        {
            Direction = ParameterDirection.Output
        };

        var depositParam = new SqlParameter("@Security_Deposit", SqlDbType.Decimal)
        {
            Precision = 12,
            Scale = 2,
            Value = deposit
        };

        await _context.Database.ExecuteSqlRawAsync(
            "EXEC [dbo].[sp_Application_Approve] @Landlord_ID, @Application_ID, @Start_Date, @End_Date, @Security_Deposit, @Terms_And_Conditions, @Lease_ID OUTPUT",
            new object[]
            {
                new SqlParameter("@Landlord_ID", SqlDbType.Int) { Value = landlordId },
                new SqlParameter("@Application_ID", SqlDbType.Int) { Value = applicationId },
                new SqlParameter("@Start_Date", SqlDbType.Date) { Value = startDate.ToDateTime(TimeOnly.MinValue) },
                new SqlParameter("@End_Date", SqlDbType.Date) { Value = dto.EndDate.Value.ToDateTime(TimeOnly.MinValue) },
                depositParam,
                new SqlParameter("@Terms_And_Conditions", SqlDbType.NVarChar, 1000)
                {
                    Value = (object?)cleanedTerms ?? DBNull.Value
                },
                leaseIdParam
            },
            ct);

        var createdLeaseId = (int)leaseIdParam.Value;
        _context.ChangeTracker.Clear();

        if (cleanedNotes != null)
        {
            var approvedApp = await _context.RentalApplications.FirstOrDefaultAsync(a => a.ApplicationId == applicationId, ct);
            if (approvedApp != null)
            {
                approvedApp.Notes = cleanedNotes;
                await _context.SaveChangesAsync(ct);
            }
        }

        var lease = await _context.LeaseContracts
            .AsNoTracking()
            .FirstAsync(l => l.LeaseId == createdLeaseId, ct);

        var updatedNotes = await _context.RentalApplications
            .AsNoTracking()
            .Where(a => a.ApplicationId == applicationId)
            .Select(a => a.Notes)
            .FirstOrDefaultAsync(ct);

        return new DecideApplicationResponseDto
        {
            Message = "Application approved and lease contract created.",
            ApplicationId = applicationId,
            Status = "Approved",
            Notes = updatedNotes,
            CancelledViewingsCount = scheduledViewingsCount,
            Lease = new CreatedLeaseBriefDto
            {
                LeaseId = lease.LeaseId,
                ApplicationId = lease.ApplicationId,
                StartDate = lease.StartDate,
                EndDate = lease.EndDate,
                SecurityDeposit = lease.SecurityDeposit,
                TermsAndConditions = lease.TermsAndConditions,
                Status = lease.Status
            }
        };
    }

    public async Task<CancelApplicationResponseDto> CancelAsync(
        int tenantId,
        int applicationId,
        string? notes,
        CancellationToken ct = default)
    {
        if (!await _context.Tenants.AnyAsync(t => t.UserId == tenantId, ct))
            throw new ForbiddenException("Access denied. Only tenants can cancel applications.");

        var application = await _context.RentalApplications
            .Include(a => a.LeaseContract)
            .FirstOrDefaultAsync(a => a.ApplicationId == applicationId, ct);

        if (application == null)
            throw new NotFoundException("Application not found.");

        if (application.TenantId != tenantId)
            throw new ForbiddenException("Access denied. You can only cancel your own applications.");

        if (application.Status != "Pending")
            throw new BadRequestException($"Only pending applications can be cancelled (Current status: {application.Status}).");

        if (application.LeaseContract != null)
            throw new BadRequestException("Cannot cancel an application that already has a lease contract.");

        if (!string.IsNullOrWhiteSpace(notes))
        {
            var trimmedNotes = notes.Trim();
            if (trimmedNotes.Length > 500)
                throw new BadRequestException("Notes cannot exceed 500 characters.");
            application.Notes = trimmedNotes;
        }

        application.Status = "Withdrawn";
        await _context.SaveChangesAsync(ct);

        return new CancelApplicationResponseDto
        {
            Message = "Application withdrawn successfully.",
            ApplicationId = application.ApplicationId,
            Status = application.Status,
            Notes = application.Notes
        };
    }
}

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

    public ApplicationService(AppDbContext context)
    {
        _context = context;
    }

    public async Task<ApplicationResponseDto> CreateAsync(int tenantId, CreateApplicationDto dto)
    {
        if (dto.PropertyId <= 0)
            throw new BadRequestException("Invalid PropertyId.");

        if (!await _context.Tenants.AnyAsync(t => t.UserId == tenantId))
            throw new ForbiddenException("Access denied. Only tenants can submit rental applications.");

        await LeaseLifecycleHelper.SyncExpiredLeasesAsync(_context);

        var property = await _context.RentalProperties.FindAsync(dto.PropertyId);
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
             (a.Status == "Approved" && (a.LeaseContract == null || a.LeaseContract.Status == "Active" || a.LeaseContract.Status == "Pending Termination"))));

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
        await _context.SaveChangesAsync();

        var tenantName = await _context.Users
            .AsNoTracking()
            .Where(u => u.UserId == tenantId)
            .Select(u => u.Fname + " " + u.Lname)
            .FirstAsync();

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

    public async Task<List<ApplicationResponseDto>> GetMyTenantApplicationsAsync(int tenantId)
    {
        if (!await _context.Tenants.AnyAsync(t => t.UserId == tenantId))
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
            .ToListAsync();
    }

    public async Task<List<ApplicationResponseDto>> GetMyLandlordApplicationsAsync(int landlordId)
    {
        if (!await _context.Landlords.AnyAsync(l => l.UserId == landlordId))
            throw new ForbiddenException("Access denied. Only landlords can view incoming property applications.");

        return await _context.RentalApplications
            .AsNoTracking()
            .Where(a => a.Property.LandlordId == landlordId && a.Status != "Withdrawn")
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
            .ToListAsync();
    }

    public async Task<DecideApplicationResponseDto> DecideAsync(int landlordId, int applicationId, DecideApplicationDto dto)
    {
        if (!await _context.Landlords.AnyAsync(l => l.UserId == landlordId))
            throw new ForbiddenException("Access denied. Only landlords can decide on applications.");

        await LeaseLifecycleHelper.SyncExpiredLeasesAsync(_context);

        var application = await _context.RentalApplications
            .Include(a => a.Property)
            .Include(a => a.LeaseContract)
            .FirstOrDefaultAsync(a => a.ApplicationId == applicationId);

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

            await _context.SaveChangesAsync();
            return new DecideApplicationResponseDto
            {
                Message = "Application rejected.",
                ApplicationId = application.ApplicationId,
                Status = application.Status,
                Notes = application.Notes
            };
        }

        var startDate = dto.StartDate ?? application.MoveInDate ?? DateOnly.FromDateTime(DateTime.Today);
        if (dto.EndDate == null || dto.EndDate.Value <= startDate)
            throw new BadRequestException("End date must be after start date.");

        var deposit = dto.SecurityDeposit ?? 0m;
        if (deposit < 0m || deposit > 1000000m)
            throw new BadRequestException("Security deposit must be between 0 and 1,000,000 EGP.");

        if (!string.IsNullOrWhiteSpace(dto.TermsAndConditions) && dto.TermsAndConditions.Trim().Length > 1000)
            throw new BadRequestException("Terms and conditions cannot exceed 1000 characters.");

        if (application.LeaseContract != null)
            throw new BadRequestException("A lease contract already exists for this application.");

        if (application.Property.Status != "Available")
            throw new BadRequestException("This property is no longer available.");

        var hasActiveLease = await _context.LeaseContracts
            .AnyAsync(l =>
                l.Application.PropertyId == application.PropertyId &&
                (l.Status == "Active" || l.Status == "Pending Termination"));
        if (hasActiveLease)
            throw new BadRequestException("This property already has an active lease contract.");

        await using var tx = await _context.Database.BeginTransactionAsync();

        application.Status = "Approved";
        application.Property.Status = "Rented";
        if (cleanedNotes != null)
            application.Notes = cleanedNotes;

        var otherPendingApps = await _context.RentalApplications
            .Where(a =>
                a.PropertyId == application.PropertyId &&
                a.ApplicationId != application.ApplicationId &&
                a.Status == "Pending")
            .ToListAsync();

        foreach (var other in otherPendingApps)
        {
            other.Status = "Rejected";
            other.Notes = "Property was rented to another applicant.";
        }

        var scheduledViewings = await _context.PropertyViewings
            .Where(v =>
                v.PropertyId == application.PropertyId &&
                v.Status == "Scheduled")
            .ToListAsync();

        foreach (var viewing in scheduledViewings)
        {
            viewing.Status = "Cancelled";
            viewing.FeedbackNotes = "Automatically cancelled because the property has been rented.";
        }

        var lease = new LeaseContract
        {
            ApplicationId = application.ApplicationId,
            StartDate = startDate,
            EndDate = dto.EndDate.Value,
            SecurityDeposit = deposit,
            TermsAndConditions = string.IsNullOrWhiteSpace(dto.TermsAndConditions) ? null : dto.TermsAndConditions.Trim(),
            Status = "Active"
        };

        _context.LeaseContracts.Add(lease);
        await _context.SaveChangesAsync();

        // Generate initial invoices with OriginalAmount = AmountToPay and AdjustmentTotal = 0
        var today = DateOnly.FromDateTime(DateTime.Today);
        var dueDate = startDate > today ? startDate : today.AddDays(7);
        var monthlyRent = application.MonthlyRent ?? application.Property.Price;

        if (deposit > 0)
        {
            _context.Invoices.Add(new Invoice
            {
                LeaseId = lease.LeaseId,
                IssueDate = today,
                DueDate = dueDate,
                AmountToPay = deposit,
                OriginalAmount = deposit,
                AdjustmentTotal = 0m,
                Type = "Security Deposit",
                Status = "Unpaid"
            });
        }

        _context.Invoices.Add(new Invoice
        {
            LeaseId = lease.LeaseId,
            IssueDate = today,
            DueDate = dueDate,
            AmountToPay = monthlyRent,
            OriginalAmount = monthlyRent,
            AdjustmentTotal = 0m,
            Type = "Monthly Rent",
            Status = "Unpaid"
        });

        await _context.SaveChangesAsync();
        await tx.CommitAsync();

        return new DecideApplicationResponseDto
        {
            Message = "Application approved and lease contract created.",
            ApplicationId = application.ApplicationId,
            Status = application.Status,
            Notes = application.Notes,
            CancelledViewingsCount = scheduledViewings.Count,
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

    public async Task<CancelApplicationResponseDto> CancelAsync(int tenantId, int applicationId, string? notes)
    {
        if (!await _context.Tenants.AnyAsync(t => t.UserId == tenantId))
            throw new ForbiddenException("Access denied. Only tenants can cancel applications.");

        var application = await _context.RentalApplications
            .Include(a => a.LeaseContract)
            .FirstOrDefaultAsync(a => a.ApplicationId == applicationId);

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
        await _context.SaveChangesAsync();

        return new CancelApplicationResponseDto
        {
            Message = "Application withdrawn successfully.",
            ApplicationId = application.ApplicationId,
            Status = application.Status,
            Notes = application.Notes
        };
    }
}

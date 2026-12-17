using Microsoft.EntityFrameworkCore;
using Rental_Property_website.Data;
using Rental_Property_website.DTOs.Viewings;
using Rental_Property_website.Exceptions;
using Rental_Property_website.Models;
using Rental_Property_website.Services.Interfaces;

namespace Rental_Property_website.Services.Implementations;

public class ViewingService : IViewingService
{
    private readonly AppDbContext _context;

    private static readonly HashSet<string> ValidStatuses = new(StringComparer.OrdinalIgnoreCase)
    {
        "Scheduled", "Completed", "Cancelled", "No-Show"
    };

    public ViewingService(AppDbContext context)
    {
        _context = context;
    }

    public Task<int> SyncElapsedViewingsAsync(CancellationToken ct = default)
        => ViewingLifecycleHelper.SyncElapsedViewingsAsync(_context, ct);

    private static ViewingResponseDto MapToDto(PropertyViewing v)
    {
        return new ViewingResponseDto
        {
            TenantId = v.TenantId,
            TenantName = v.Tenant?.User != null
                ? $"{v.Tenant.User.Fname} {v.Tenant.User.Lname}"
                : string.Empty,
            TenantPhone = v.Tenant?.User?.Phone,
            PropertyId = v.PropertyId,
            PropertyAddress = v.Property?.Address ?? string.Empty,
            PropertyDistrict = v.Property?.District ?? string.Empty,
            PropertyPrice = v.Property?.Price ?? 0m,
            LandlordId = v.Property?.LandlordId ?? 0,
            LandlordName = v.Property?.Landlord?.User != null
                ? $"{v.Property.Landlord.User.Fname} {v.Property.Landlord.User.Lname}"
                : string.Empty,
            LandlordPhone = v.Property?.Landlord?.User?.Phone,
            ViewingDate = v.ViewingDate,
            ViewingTime = v.ViewingTime.ToString("HH:mm"),
            Status = v.Status,
            FeedbackNotes = v.FeedbackNotes
        };
    }

    public async Task<ViewingResponseDto> ScheduleAsync(int tenantId, CreateViewingDto dto)
    {
        if (!await _context.Tenants.AnyAsync(t => t.UserId == tenantId))
            throw new ForbiddenException("Only tenants can schedule property viewings.");

        if (!TimeOnly.TryParse(dto.ViewingTime.Trim(), out var parsedTime))
            throw new BadRequestException("Invalid viewingTime format. Use HH:mm (e.g. 14:30).");

        var viewingDateTime = dto.ViewingDate.ToDateTime(parsedTime);
        if (viewingDateTime <= AppClock.LocalNow)
            throw new BadRequestException("Viewing date and time must be in the future.");

        await LeaseLifecycleHelper.SyncExpiredLeasesAsync(_context);
        await SyncElapsedViewingsAsync();

        var property = await _context.RentalProperties
            .FirstOrDefaultAsync(p => p.PropertyId == dto.PropertyId);

        if (property == null)
            throw new NotFoundException("Property not found.");

        if (property.LandlordId == tenantId)
            throw new BadRequestException("You cannot schedule a viewing for your own property.");

        if (property.Status != "Available")
            throw new BadRequestException("You can only schedule viewings for available properties.");

        var cleanedNotes = string.IsNullOrWhiteSpace(dto.FeedbackNotes) ? null : dto.FeedbackNotes.Trim();

        var existingViewing = await _context.PropertyViewings
            .FirstOrDefaultAsync(v =>
                v.TenantId == tenantId &&
                v.PropertyId == dto.PropertyId &&
                v.ViewingDate == dto.ViewingDate);

        if (existingViewing != null)
        {
            if (existingViewing.Status == "Cancelled")
            {
                existingViewing.ViewingTime = parsedTime;
                existingViewing.Status = "Scheduled";
                existingViewing.FeedbackNotes = cleanedNotes;
            }
            else
            {
                throw new ConflictException(
                    $"You already have a viewing record for this property on {dto.ViewingDate:yyyy-MM-dd} (Status: {existingViewing.Status}).");
            }
        }
        else
        {
            _context.PropertyViewings.Add(new PropertyViewing
            {
                TenantId = tenantId,
                PropertyId = dto.PropertyId,
                ViewingDate = dto.ViewingDate,
                ViewingTime = parsedTime,
                Status = "Scheduled",
                FeedbackNotes = cleanedNotes
            });
        }

        try
        {
            await _context.SaveChangesAsync();
        }
        catch (DbUpdateException)
        {
            throw new ConflictException("A viewing for this property on this date already exists.");
        }

        var saved = await _context.PropertyViewings
            .AsNoTracking()
            .Include(v => v.Tenant).ThenInclude(t => t.User)
            .Include(v => v.Property).ThenInclude(p => p.Landlord).ThenInclude(l => l.User)
            .FirstAsync(v =>
                v.TenantId == tenantId &&
                v.PropertyId == dto.PropertyId &&
                v.ViewingDate == dto.ViewingDate);

        return MapToDto(saved);
    }

    public async Task<List<ViewingResponseDto>> GetTenantViewingsAsync(int tenantId, string? status)
    {
        await SyncElapsedViewingsAsync();

        var query = _context.PropertyViewings
            .AsNoTracking()
            .Include(v => v.Tenant).ThenInclude(t => t.User)
            .Include(v => v.Property).ThenInclude(p => p.Landlord).ThenInclude(l => l.User)
            .Where(v => v.TenantId == tenantId);

        if (!string.IsNullOrWhiteSpace(status))
        {
            var st = status.Trim();
            query = query.Where(v => v.Status == st);
        }

        var viewings = await query
            .OrderByDescending(v => v.ViewingDate)
            .ThenByDescending(v => v.ViewingTime)
            .ToListAsync();

        return viewings.Select(MapToDto).ToList();
    }

    public async Task<List<ViewingResponseDto>> GetLandlordViewingsAsync(int landlordId, string? status)
    {
        await SyncElapsedViewingsAsync();

        var query = _context.PropertyViewings
            .AsNoTracking()
            .Include(v => v.Tenant).ThenInclude(t => t.User)
            .Include(v => v.Property).ThenInclude(p => p.Landlord).ThenInclude(l => l.User)
            .Where(v => v.Property.LandlordId == landlordId);

        if (!string.IsNullOrWhiteSpace(status))
        {
            var st = status.Trim();
            query = query.Where(v => v.Status == st);
        }

        var viewings = await query
            .OrderByDescending(v => v.ViewingDate)
            .ThenByDescending(v => v.ViewingTime)
            .ToListAsync();

        return viewings.Select(MapToDto).ToList();
    }

    public async Task<List<ViewingResponseDto>> GetAllForAdminAsync(string? status)
    {
        await SyncElapsedViewingsAsync();

        var query = _context.PropertyViewings
            .AsNoTracking()
            .Include(v => v.Tenant).ThenInclude(t => t.User)
            .Include(v => v.Property).ThenInclude(p => p.Landlord).ThenInclude(l => l.User)
            .AsQueryable();

        if (!string.IsNullOrWhiteSpace(status))
        {
            var st = status.Trim();
            query = query.Where(v => v.Status == st);
        }

        var viewings = await query
            .OrderByDescending(v => v.ViewingDate)
            .ThenByDescending(v => v.ViewingTime)
            .ToListAsync();

        return viewings.Select(MapToDto).ToList();
    }

    public async Task<ViewingResponseDto> UpdateStatusAsync(
        int currentUserId,
        string currentRole,
        int propertyId,
        int tenantId,
        DateOnly viewingDate,
        UpdateViewingStatusDto dto)
    {
        var normalizedStatus = ValidStatuses
            .FirstOrDefault(s => s.Equals(dto.Status.Trim(), StringComparison.OrdinalIgnoreCase));

        if (normalizedStatus == null)
            throw new BadRequestException("Invalid status. Allowed: Scheduled, Completed, Cancelled, No-Show.");

        await LeaseLifecycleHelper.SyncExpiredLeasesAsync(_context);
        await SyncElapsedViewingsAsync();

        var viewing = await _context.PropertyViewings
            .Include(v => v.Tenant).ThenInclude(t => t.User)
            .Include(v => v.Property).ThenInclude(p => p.Landlord).ThenInclude(l => l.User)
            .FirstOrDefaultAsync(v =>
                v.PropertyId == propertyId &&
                v.TenantId == tenantId &&
                v.ViewingDate == viewingDate);

        if (viewing == null)
            throw new NotFoundException("Viewing appointment not found.");

        var viewingDateTime = viewing.ViewingDate.ToDateTime(viewing.ViewingTime);
        var now = AppClock.LocalNow;

        if (currentRole == "Tenant")
        {
            if (viewing.TenantId != currentUserId)
                throw new ForbiddenException("You can only manage your own viewings.");

            if (normalizedStatus != "Cancelled")
                throw new BadRequestException("Tenants can only cancel their upcoming scheduled viewings.");

            if (viewing.Status != "Scheduled")
                throw new BadRequestException($"Only scheduled viewings can be cancelled (Current status: {viewing.Status}).");

            if (viewingDateTime <= now)
                throw new BadRequestException("Cannot cancel a viewing whose scheduled date and time have already passed.");
        }
        else if (currentRole == "Landlord")
        {
            if (viewing.Property.LandlordId != currentUserId)
                throw new ForbiddenException("You can only manage viewings for your own properties.");

            if (normalizedStatus != "Cancelled")
                throw new BadRequestException("Landlords can only cancel a scheduled viewing. Completed and No-Show statuses are updated automatically after the viewing time passes.");

            if (viewing.Status != "Scheduled")
                throw new BadRequestException($"Only scheduled viewings can be cancelled (Current status: {viewing.Status}).");

            if (viewingDateTime <= now)
                throw new BadRequestException("Cannot cancel a viewing whose scheduled date and time have already passed.");
        }
        else if (currentRole != "Admin")
        {
            throw new ForbiddenException("Access denied.");
        }

        if (normalizedStatus == "Scheduled" &&
            viewing.Status != "Scheduled" &&
            viewing.Property.Status != "Available")
        {
            throw new BadRequestException(
                $"Cannot reschedule viewing because this property is currently \"{viewing.Property.Status}\".");
        }

        viewing.Status = normalizedStatus;
        if (dto.FeedbackNotes != null)
            viewing.FeedbackNotes = string.IsNullOrWhiteSpace(dto.FeedbackNotes) ? null : dto.FeedbackNotes.Trim();

        await _context.SaveChangesAsync();
        return MapToDto(viewing);
    }
}

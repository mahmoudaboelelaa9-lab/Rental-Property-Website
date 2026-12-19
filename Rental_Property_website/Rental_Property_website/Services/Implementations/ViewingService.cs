using System.Data;
using Microsoft.Data.SqlClient;
using Microsoft.EntityFrameworkCore;
using Rental_Property_website.Data;
using Rental_Property_website.DTOs.Common;
using Rental_Property_website.DTOs.Viewings;
using Rental_Property_website.Exceptions;
using Rental_Property_website.Models;
using Rental_Property_website.Services.Interfaces;

namespace Rental_Property_website.Services.Implementations
{
    public class ViewingService : IViewingService
    {
        private static readonly HashSet<string> ValidStatuses = new HashSet<string>(StringComparer.OrdinalIgnoreCase)
        {
            "Scheduled", "Completed", "Cancelled", "No-Show"
        };

        private readonly AppDbContext _context;
        private readonly ILogger<ViewingService> _logger;

        public ViewingService(AppDbContext context, ILogger<ViewingService> logger)
        {
            _context = context;
            _logger = logger;
        }

        public Task<int> SyncElapsedViewingsAsync(CancellationToken ct = default)
        {
            return ViewingLifecycleHelper.SyncElapsedViewingsAsync(_context, ct);
        }

        private static IQueryable<ViewingResponseDto> ProjectViewings(IQueryable<PropertyViewing> query)
        {
            return query.Select(v => new ViewingResponseDto
            {
                TenantId = v.TenantId,
                TenantName = v.Tenant.User.Fname + " " + v.Tenant.User.Lname,
                TenantPhone = v.Tenant.User.Phone,
                PropertyId = v.PropertyId,
                PropertyAddress = v.Property.Address,
                PropertyDistrict = v.Property.District,
                PropertyPrice = v.Property.Price,
                LandlordId = v.Property.LandlordId,
                LandlordName = v.Property.Landlord.User.Fname + " " + v.Property.Landlord.User.Lname,
                LandlordPhone = v.Property.Landlord.User.Phone,
                ViewingDate = v.ViewingDate,
                ViewingTime = v.ViewingTime.ToString("HH:mm"),
                Status = v.Status,
                FeedbackNotes = v.FeedbackNotes
            });
        }

        public async Task<ViewingResponseDto> ScheduleAsync(
            int tenantId,
            CreateViewingDto dto,
            CancellationToken ct = default)
        {
            var isTenant = await _context.Tenants
                .AsNoTracking()
                .AnyAsync(t => t.UserId == tenantId, ct);

            if (!isTenant)
            {
                throw new ForbiddenException("Only tenants can schedule property viewings.");
            }

            if (!TimeOnly.TryParse(dto.ViewingTime.Trim(), out var parsedTime))
            {
                throw new BadRequestException("Invalid viewingTime format. Use HH:mm (e.g. 14:30).");
            }

            var normalizedTime = new TimeOnly(parsedTime.Hour, parsedTime.Minute, 0);
            var viewingDateTime = dto.ViewingDate.ToDateTime(normalizedTime);
            if (viewingDateTime <= AppClock.LocalNow)
            {
                throw new BadRequestException("Viewing date and time must be in the future.");
            }

            await LeaseLifecycleHelper.SyncExpiredLeasesAsync(_context, ct);
            await SyncElapsedViewingsAsync(ct);

            string? cleanedNotes = null;
            if (!string.IsNullOrWhiteSpace(dto.FeedbackNotes))
            {
                cleanedNotes = dto.FeedbackNotes.Trim();
            }

            await using var tx = await _context.Database.BeginTransactionAsync(ct);

            // Lock target property row inside transaction to prevent concurrent cross-tenant slot collisions.
            await _context.Database.ExecuteSqlRawAsync(
                "SELECT [Property_ID] FROM [dbo].[Rental_Property] WITH (UPDLOCK, HOLDLOCK) WHERE [Property_ID] = @PropertyId",
                new object[] { new SqlParameter("@PropertyId", SqlDbType.Int) { Value = dto.PropertyId } },
                ct);

            var property = await _context.RentalProperties
                .AsNoTracking()
                .Where(p => p.PropertyId == dto.PropertyId)
                .Select(p => new { p.PropertyId, p.LandlordId, p.Status })
                .FirstOrDefaultAsync(ct);

            if (property == null)
            {
                throw new NotFoundException("Property not found.");
            }

            if (property.LandlordId == tenantId)
            {
                throw new BadRequestException("You cannot schedule a viewing for your own property.");
            }

            if (property.Status != "Available")
            {
                throw new BadRequestException("You can only schedule viewings for available properties.");
            }

            var overlappingSlot = await _context.PropertyViewings
                .AnyAsync(v =>
                    v.PropertyId == dto.PropertyId
                    && v.ViewingDate == dto.ViewingDate
                    && v.ViewingTime == normalizedTime
                    && v.Status == "Scheduled"
                    && v.TenantId != tenantId, ct);

            if (overlappingSlot)
            {
                throw new ConflictException(
                    $"Another tenant already has a scheduled viewing at this property on {dto.ViewingDate:yyyy-MM-dd} at {normalizedTime:HH:mm}. Please select a different time.");
            }

            var existingViewing = await _context.PropertyViewings
                .FirstOrDefaultAsync(v =>
                    v.TenantId == tenantId
                    && v.PropertyId == dto.PropertyId
                    && v.ViewingDate == dto.ViewingDate, ct);

            if (existingViewing != null)
            {
                if (existingViewing.Status == "Cancelled")
                {
                    existingViewing.ViewingTime = normalizedTime;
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
                    ViewingTime = normalizedTime,
                    Status = "Scheduled",
                    FeedbackNotes = cleanedNotes
                });
            }

            try
            {
                await _context.SaveChangesAsync(ct);
                await tx.CommitAsync(ct);
            }
            catch (DbUpdateException)
            {
                throw new ConflictException("A viewing for this property on this date already exists.");
            }

            _logger.LogInformation(
                "Tenant {TenantId} scheduled viewing for Property {PropertyId} on {Date} at {Time}.",
                tenantId,
                dto.PropertyId,
                dto.ViewingDate,
                normalizedTime);

            var createdQuery = _context.PropertyViewings
                .AsNoTracking()
                .Where(v => v.TenantId == tenantId && v.PropertyId == dto.PropertyId && v.ViewingDate == dto.ViewingDate);

            return await ProjectViewings(createdQuery).FirstAsync(ct);
        }

        public async Task<PagedResult<ViewingResponseDto>> GetTenantViewingsAsync(
            int tenantId,
            string? status,
            PaginationParams paging,
            CancellationToken ct = default)
        {
            await SyncElapsedViewingsAsync(ct);

            var query = _context.PropertyViewings
                .AsNoTracking()
                .Where(v => v.TenantId == tenantId);

            if (!string.IsNullOrWhiteSpace(status))
            {
                var trimmedStatus = status.Trim();
                query = query.Where(v => v.Status == trimmedStatus);
            }

            var totalCount = await query.CountAsync(ct);

            var pagedQuery = query
                .OrderByDescending(v => v.ViewingDate)
                .ThenByDescending(v => v.ViewingTime)
                .Skip(paging.Skip)
                .Take(paging.PageSize);

            var items = await ProjectViewings(pagedQuery).ToListAsync(ct);

            return PagedResult<ViewingResponseDto>.Create(items, totalCount, paging.PageNumber, paging.PageSize);
        }

        public async Task<PagedResult<ViewingResponseDto>> GetLandlordViewingsAsync(
            int landlordId,
            string? status,
            int? propertyId,
            PaginationParams paging,
            CancellationToken ct = default)
        {
            await SyncElapsedViewingsAsync(ct);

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
                    throw new ForbiddenException("Access denied. You can only filter viewings on your own properties.");
                }
            }

            var query = _context.PropertyViewings
                .AsNoTracking()
                .Where(v => v.Property.LandlordId == landlordId);

            if (propertyId.HasValue)
            {
                query = query.Where(v => v.PropertyId == propertyId.Value);
            }

            if (!string.IsNullOrWhiteSpace(status))
            {
                var trimmedStatus = status.Trim();
                query = query.Where(v => v.Status == trimmedStatus);
            }

            var totalCount = await query.CountAsync(ct);

            var pagedQuery = query
                .OrderByDescending(v => v.ViewingDate)
                .ThenByDescending(v => v.ViewingTime)
                .Skip(paging.Skip)
                .Take(paging.PageSize);

            var items = await ProjectViewings(pagedQuery).ToListAsync(ct);

            return PagedResult<ViewingResponseDto>.Create(items, totalCount, paging.PageNumber, paging.PageSize);
        }

        public async Task<PagedResult<ViewingResponseDto>> GetAllForAdminAsync(
            string? status,
            PaginationParams paging,
            CancellationToken ct = default)
        {
            await SyncElapsedViewingsAsync(ct);

            var query = _context.PropertyViewings
                .AsNoTracking()
                .AsQueryable();

            if (!string.IsNullOrWhiteSpace(status))
            {
                var trimmedStatus = status.Trim();
                query = query.Where(v => v.Status == trimmedStatus);
            }

            var totalCount = await query.CountAsync(ct);

            var pagedQuery = query
                .OrderByDescending(v => v.ViewingDate)
                .ThenByDescending(v => v.ViewingTime)
                .Skip(paging.Skip)
                .Take(paging.PageSize);

            var items = await ProjectViewings(pagedQuery).ToListAsync(ct);

            return PagedResult<ViewingResponseDto>.Create(items, totalCount, paging.PageNumber, paging.PageSize);
        }

        public async Task<ViewingResponseDto> UpdateStatusAsync(
            int currentUserId,
            string currentRole,
            int propertyId,
            int tenantId,
            DateOnly viewingDate,
            UpdateViewingStatusDto dto,
            CancellationToken ct = default)
        {
            var normalizedStatus = ValidStatuses
                .FirstOrDefault(s => s.Equals(dto.Status.Trim(), StringComparison.OrdinalIgnoreCase));

            if (normalizedStatus == null)
            {
                throw new BadRequestException("Invalid status. Allowed: Scheduled, Completed, Cancelled, No-Show.");
            }

            await LeaseLifecycleHelper.SyncExpiredLeasesAsync(_context, ct);
            await SyncElapsedViewingsAsync(ct);

            var viewing = await _context.PropertyViewings
                .Include(v => v.Property)
                .FirstOrDefaultAsync(v =>
                    v.PropertyId == propertyId
                    && v.TenantId == tenantId
                    && v.ViewingDate == viewingDate, ct);

            if (viewing == null)
            {
                throw new NotFoundException("Viewing appointment not found.");
            }

            var viewingDateTime = viewing.ViewingDate.ToDateTime(viewing.ViewingTime);
            var now = AppClock.LocalNow;

            if (currentRole == "Tenant")
            {
                if (viewing.TenantId != currentUserId)
                {
                    throw new ForbiddenException("You can only manage your own viewings.");
                }

                if (normalizedStatus != "Cancelled")
                {
                    throw new BadRequestException("Tenants can only cancel their upcoming scheduled viewings.");
                }

                if (viewing.Status != "Scheduled")
                {
                    throw new BadRequestException($"Only scheduled viewings can be cancelled (Current status: {viewing.Status}).");
                }

                if (viewingDateTime <= now)
                {
                    throw new BadRequestException("Cannot cancel a viewing whose scheduled date and time have already passed.");
                }
            }
            else if (currentRole == "Landlord")
            {
                if (viewing.Property.LandlordId != currentUserId)
                {
                    throw new ForbiddenException("You can only manage viewings for your own properties.");
                }

                if (normalizedStatus != "Cancelled")
                {
                    throw new BadRequestException("Landlords can only cancel a scheduled viewing. Completed and No-Show statuses are updated automatically after the viewing time passes.");
                }

                if (viewing.Status != "Scheduled")
                {
                    throw new BadRequestException($"Only scheduled viewings can be cancelled (Current status: {viewing.Status}).");
                }

                if (viewingDateTime <= now)
                {
                    throw new BadRequestException("Cannot cancel a viewing whose scheduled date and time have already passed.");
                }
            }
            else if (currentRole != "Admin")
            {
                throw new ForbiddenException("Access denied.");
            }

            if (normalizedStatus == "Scheduled"
                && viewing.Status != "Scheduled"
                && viewing.Property.Status != "Available")
            {
                throw new BadRequestException(
                    $"Cannot reschedule viewing because this property is currently \"{viewing.Property.Status}\".");
            }

            viewing.Status = normalizedStatus;
            if (dto.FeedbackNotes != null)
            {
                if (string.IsNullOrWhiteSpace(dto.FeedbackNotes))
                {
                    viewing.FeedbackNotes = null;
                }
                else
                {
                    viewing.FeedbackNotes = dto.FeedbackNotes.Trim();
                }
            }

            await _context.SaveChangesAsync(ct);

            _logger.LogInformation(
                "User {UserId} ({Role}) updated viewing (Property={PropertyId}, Tenant={TenantId}, Date={Date}) to {Status}.",
                currentUserId,
                currentRole,
                propertyId,
                tenantId,
                viewingDate,
                normalizedStatus);

            var updatedQuery = _context.PropertyViewings
                .AsNoTracking()
                .Where(v => v.PropertyId == propertyId && v.TenantId == tenantId && v.ViewingDate == viewingDate);

            return await ProjectViewings(updatedQuery).FirstAsync(ct);
        }
    }
}

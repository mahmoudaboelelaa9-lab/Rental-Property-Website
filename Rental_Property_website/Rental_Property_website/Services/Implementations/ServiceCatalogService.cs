using Microsoft.EntityFrameworkCore;
using Rental_Property_website.Data;
using Rental_Property_website.DTOs.Common;
using Rental_Property_website.DTOs.Marketplace;
using Rental_Property_website.Exceptions;
using Rental_Property_website.Models;
using Rental_Property_website.Services.Interfaces;

namespace Rental_Property_website.Services.Implementations
{
    public class ServiceCatalogService : IServiceCatalogService
    {
        private readonly AppDbContext _context;
        private readonly ILogger<ServiceCatalogService> _logger;

        public ServiceCatalogService(AppDbContext context, ILogger<ServiceCatalogService> logger)
        {
            _context = context;
            _logger = logger;
        }

        public async Task<PagedResult<ServicePackageDto>> GetActiveCatalogAsync(
            string? category,
            string? q,
            PaginationParams paging,
            CancellationToken ct = default)
        {
            var query = _context.ServicePackages
                .AsNoTracking()
                .Where(p => p.IsActive);

            if (!string.IsNullOrWhiteSpace(category))
            {
                var normalizedCategory = category.Trim().ToLower();
                query = query.Where(p => p.ServiceCategory.ToLower() == normalizedCategory);
            }

            var tokens = SearchQueryHelper.Tokenize(q);
            foreach (var rawToken in tokens)
            {
                var token = rawToken;
                query = query.Where(p =>
                    p.Title.ToLower().Contains(token)
                    || p.ServiceCategory.ToLower().Contains(token)
                    || (p.Description != null && p.Description.ToLower().Contains(token))
                    || (p.EstimatedTime != null && p.EstimatedTime.ToLower().Contains(token)));
            }

            var totalCount = await query.CountAsync(ct);
            var items = await ProjectPackages(query)
                .OrderBy(p => p.ServiceCategory)
                .ThenBy(p => p.Title)
                .Skip(paging.Skip)
                .Take(paging.PageSize)
                .ToListAsync(ct);

            return PagedResult<ServicePackageDto>.Create(items, totalCount, paging.PageNumber, paging.PageSize);
        }

        public async Task<PagedResult<ServicePackageDto>> GetAllAdminCatalogAsync(
            string? category,
            bool? isActive,
            string? q,
            PaginationParams paging,
            CancellationToken ct = default)
        {
            var query = _context.ServicePackages
                .AsNoTracking()
                .AsQueryable();

            if (!string.IsNullOrWhiteSpace(category))
            {
                var normalizedCategory = category.Trim().ToLower();
                query = query.Where(p => p.ServiceCategory.ToLower() == normalizedCategory);
            }

            if (isActive.HasValue)
            {
                query = query.Where(p => p.IsActive == isActive.Value);
            }

            var tokens = SearchQueryHelper.Tokenize(q);
            foreach (var rawToken in tokens)
            {
                var token = rawToken;
                query = query.Where(p =>
                    p.Title.ToLower().Contains(token)
                    || p.ServiceCategory.ToLower().Contains(token)
                    || (p.Description != null && p.Description.ToLower().Contains(token))
                    || (p.EstimatedTime != null && p.EstimatedTime.ToLower().Contains(token))
                    || (p.Admin.User.Fname + " " + p.Admin.User.Lname).ToLower().Contains(token));
            }

            var totalCount = await query.CountAsync(ct);
            var items = await ProjectPackages(query)
                .OrderByDescending(p => p.IsActive)
                .ThenBy(p => p.ServiceCategory)
                .ThenBy(p => p.Title)
                .Skip(paging.Skip)
                .Take(paging.PageSize)
                .ToListAsync(ct);

            return PagedResult<ServicePackageDto>.Create(items, totalCount, paging.PageNumber, paging.PageSize);
        }

        public async Task<ServicePackageDto> CreatePackageAsync(
            int adminId,
            CreateServicePackageDto dto,
            CancellationToken ct = default)
        {
            var isAdmin = await _context.Admins
                .AsNoTracking()
                .AnyAsync(a => a.UserId == adminId, ct);

            if (!isAdmin)
            {
                throw new ForbiddenException("Access denied. Only admins can manage the service catalog.");
            }

            var title = dto.Title.Trim();
            var category = dto.ServiceCategory.Trim();
            if (string.IsNullOrEmpty(title) || string.IsNullOrEmpty(category))
            {
                throw new BadRequestException("Title and service category are required.");
            }

            if (dto.Price < 0.01m || dto.Price > 1000000m)
            {
                throw new BadRequestException("Price must be between 0.01 and 1,000,000 EGP.");
            }

            string? description = null;
            if (!string.IsNullOrWhiteSpace(dto.Description))
            {
                description = dto.Description.Trim();
            }

            if (description != null && description.Length > 500)
            {
                throw new BadRequestException("Description cannot exceed 500 characters.");
            }

            string? estimatedTime = null;
            if (!string.IsNullOrWhiteSpace(dto.EstimatedTime))
            {
                estimatedTime = dto.EstimatedTime.Trim();
            }

            if (estimatedTime != null && estimatedTime.Length > 50)
            {
                throw new BadRequestException("Estimated time cannot exceed 50 characters.");
            }

            var package = new ServicePackage
            {
                AdminId = adminId,
                AddedDate = AppClock.LocalToday,
                Title = title,
                ServiceCategory = category,
                Description = description,
                EstimatedTime = estimatedTime,
                Price = dto.Price,
                IsActive = dto.IsActive
            };

            _context.ServicePackages.Add(package);
            await _context.SaveChangesAsync(ct);

            _logger.LogInformation("Admin {AdminId} created ServicePackage {PackageId} ({Title}).", adminId, package.PackageId, package.Title);
            return await LoadPackageByIdAsync(package.PackageId, ct);
        }

        public async Task<ServicePackageDto> UpdatePackageAsync(
            int packageId,
            UpdateServicePackageDto dto,
            CancellationToken ct = default)
        {
            var package = await _context.ServicePackages
                .FirstOrDefaultAsync(p => p.PackageId == packageId, ct);

            if (package == null)
            {
                throw new NotFoundException("Service package not found.");
            }

            var title = dto.Title.Trim();
            var category = dto.ServiceCategory.Trim();
            if (string.IsNullOrEmpty(title) || string.IsNullOrEmpty(category))
            {
                throw new BadRequestException("Title and service category are required.");
            }

            if (dto.Price < 0.01m || dto.Price > 1000000m)
            {
                throw new BadRequestException("Price must be between 0.01 and 1,000,000 EGP.");
            }

            string? description = null;
            if (!string.IsNullOrWhiteSpace(dto.Description))
            {
                description = dto.Description.Trim();
            }

            if (description != null && description.Length > 500)
            {
                throw new BadRequestException("Description cannot exceed 500 characters.");
            }

            string? estimatedTime = null;
            if (!string.IsNullOrWhiteSpace(dto.EstimatedTime))
            {
                estimatedTime = dto.EstimatedTime.Trim();
            }

            if (estimatedTime != null && estimatedTime.Length > 50)
            {
                throw new BadRequestException("Estimated time cannot exceed 50 characters.");
            }

            package.Title = title;
            package.ServiceCategory = category;
            package.Description = description;
            package.EstimatedTime = estimatedTime;
            package.Price = dto.Price;

            await _context.SaveChangesAsync(ct);
            _logger.LogInformation("Updated ServicePackage {PackageId}.", packageId);
            return await LoadPackageByIdAsync(package.PackageId, ct);
        }

        public async Task<ServicePackageDto> TogglePackageAsync(
            int packageId,
            bool? isActive = null,
            CancellationToken ct = default)
        {
            var package = await _context.ServicePackages
                .FirstOrDefaultAsync(p => p.PackageId == packageId, ct);

            if (package == null)
            {
                throw new NotFoundException("Service package not found.");
            }

            package.IsActive = isActive ?? !package.IsActive;
            await _context.SaveChangesAsync(ct);
            _logger.LogInformation("Toggled ServicePackage {PackageId} IsActive={IsActive}.", packageId, package.IsActive);

            return await LoadPackageByIdAsync(package.PackageId, ct);
        }

        private async Task<ServicePackageDto> LoadPackageByIdAsync(int packageId, CancellationToken ct)
        {
            var packageQuery = _context.ServicePackages
                .AsNoTracking()
                .Where(p => p.PackageId == packageId);

            var dto = await ProjectPackages(packageQuery).FirstOrDefaultAsync(ct);
            if (dto == null)
            {
                throw new NotFoundException("Service package not found.");
            }

            return dto;
        }

        private static IQueryable<ServicePackageDto> ProjectPackages(IQueryable<ServicePackage> query)
        {
            return query.Select(p => new ServicePackageDto
            {
                PackageId = p.PackageId,
                AdminId = p.AdminId,
                AdminName = p.Admin.User.Fname + " " + p.Admin.User.Lname,
                AddedDate = p.AddedDate,
                Title = p.Title,
                ServiceCategory = p.ServiceCategory,
                Description = p.Description,
                EstimatedTime = p.EstimatedTime,
                Price = p.Price,
                IsActive = p.IsActive,
                OrderUsageCount = p.OrderItems.Count()
            });
        }
    }
}

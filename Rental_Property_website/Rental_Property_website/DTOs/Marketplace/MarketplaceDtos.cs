using System.ComponentModel.DataAnnotations;

namespace Rental_Property_website.DTOs.Marketplace;

public class ServicePackageDto
{
    public int PackageId { get; set; }
    public int AdminId { get; set; }
    public string AdminName { get; set; } = string.Empty;
    public DateOnly AddedDate { get; set; }
    public string Title { get; set; } = string.Empty;
    public string ServiceCategory { get; set; } = string.Empty;
    public string? Description { get; set; }
    public string? EstimatedTime { get; set; }
    public decimal Price { get; set; }
    public bool IsActive { get; set; }
    public int OrderUsageCount { get; set; }
}

public class CreateServicePackageDto
{
    [Required, MaxLength(120)]
    public string Title { get; set; } = string.Empty;

    [Required, MaxLength(80)]
    public string ServiceCategory { get; set; } = string.Empty;

    [MaxLength(500)]
    public string? Description { get; set; }

    [MaxLength(50)]
    public string? EstimatedTime { get; set; }

    [Range(typeof(decimal), "0.01", "1000000")]
    public decimal Price { get; set; }

    public bool IsActive { get; set; } = true;
}

public class UpdateServicePackageDto
{
    [Required, MaxLength(120)]
    public string Title { get; set; } = string.Empty;

    [Required, MaxLength(80)]
    public string ServiceCategory { get; set; } = string.Empty;

    [MaxLength(500)]
    public string? Description { get; set; }

    [MaxLength(50)]
    public string? EstimatedTime { get; set; }

    [Range(typeof(decimal), "0.01", "1000000")]
    public decimal Price { get; set; }
}

public class ToggleServicePackageDto
{
    public bool? IsActive { get; set; }
}

public class CreateServiceOrderItemDto
{
    [Range(1, int.MaxValue)]
    public int PackageId { get; set; }

    [Range(1, 1000)]
    public int Quantity { get; set; } = 1;
}

public class CreateServiceOrderDto
{
    public int? MaintenanceReqId { get; set; }

    [Required, MinLength(1)]
    public List<CreateServiceOrderItemDto> Items { get; set; } = new();
}

public class UpdateServiceOrderStatusDto
{
    [Required, MaxLength(30)]
    public string Status { get; set; } = string.Empty;
}

public class ServiceOrderItemDto
{
    public int PackageId { get; set; }
    public string PackageTitle { get; set; } = string.Empty;
    public string ServiceCategory { get; set; } = string.Empty;
    public string? EstimatedTime { get; set; }
    public int Quantity { get; set; }
    public decimal UnitPrice { get; set; }
    public decimal LineTotal { get; set; }
}

public class ServiceOrderDto
{
    public int OrderId { get; set; }
    public int LandlordId { get; set; }
    public string LandlordName { get; set; } = string.Empty;
    public int? MaintenanceReqId { get; set; }
    public string? MaintenanceSummary { get; set; }
    public string? PropertyAddress { get; set; }
    public string? District { get; set; }
    public DateOnly OrderDate { get; set; }
    public string Status { get; set; } = string.Empty;
    public decimal TotalAmount { get; set; }
    public int TotalItemsCount { get; set; }
    public int? ExpenseId { get; set; }
    public List<ServiceOrderItemDto> Items { get; set; } = new();
}

public class LandlordMaintenanceOptionDto
{
    public int ReqId { get; set; }
    public string PropertyAddress { get; set; } = string.Empty;
    public string District { get; set; } = string.Empty;
    public string TenantName { get; set; } = string.Empty;
    public string Description { get; set; } = string.Empty;
    public string Status { get; set; } = string.Empty;
    public DateOnly RequestDate { get; set; }
}

using System.ComponentModel.DataAnnotations;
using Rental_Property_website.Validation;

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
    [Required(ErrorMessage = "Package title is required."), MaxLength(120)]
    public string Title { get; set; } = string.Empty;

    [Required(ErrorMessage = "Service category is required."), MaxLength(80)]
    public string ServiceCategory { get; set; } = string.Empty;

    [MaxLength(500)]
    public string? Description { get; set; }

    [MaxLength(50)]
    public string? EstimatedTime { get; set; }

    [Range(typeof(decimal), "0.01", "1000000", ParseLimitsInInvariantCulture = true, ErrorMessage = "Price must be between 0.01 and 1,000,000 EGP.")]
    public decimal Price { get; set; }

    public bool IsActive { get; set; } = true;
}

public class UpdateServicePackageDto
{
    [Required(ErrorMessage = "Package title is required."), MaxLength(120)]
    public string Title { get; set; } = string.Empty;

    [Required(ErrorMessage = "Service category is required."), MaxLength(80)]
    public string ServiceCategory { get; set; } = string.Empty;

    [MaxLength(500)]
    public string? Description { get; set; }

    [MaxLength(50)]
    public string? EstimatedTime { get; set; }

    [Range(typeof(decimal), "0.01", "1000000", ParseLimitsInInvariantCulture = true, ErrorMessage = "Price must be between 0.01 and 1,000,000 EGP.")]
    public decimal Price { get; set; }
}

public class ToggleServicePackageDto
{
    public bool? IsActive { get; set; }
}

public class CreateServiceOrderItemDto
{
    [Range(1, int.MaxValue, ErrorMessage = "Every order item must reference a valid service package.")]
    public int PackageId { get; set; }

    [Range(1, 1000, ErrorMessage = "Quantity must be between 1 and 1,000.")]
    public int Quantity { get; set; } = 1;
}

public class CreateServiceOrderDto
{
    [Range(1, int.MaxValue, ErrorMessage = "Invalid maintenance request ID.")]
    public int? MaintenanceReqId { get; set; }

    [Required(ErrorMessage = "At least one service package must be included in the order."), MinLength(1, ErrorMessage = "At least one service package must be included in the order.")]
    public List<CreateServiceOrderItemDto> Items { get; set; } = new();
}

public class UpdateServiceOrderStatusDto
{
    [Required(ErrorMessage = "Service order status is required."), MaxLength(30)]
    [AllowedStringValues("Pending", "Confirmed", "In Progress", "Completed", "Cancelled", ErrorMessage = "Invalid status. Allowed: Pending, Confirmed, In Progress, Completed, Cancelled.")]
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

using System.ComponentModel.DataAnnotations;

namespace Rental_Property_website.DTOs.Maintenance;

public class CreateMaintenanceRequestDto
{
    [Range(1, int.MaxValue)]
    public int LeaseId { get; set; }

    [Required, MaxLength(500)]
    public string Description { get; set; } = string.Empty;
}

public class StartMaintenanceDto
{
    [Range(typeof(decimal), "0.01", "1000000")]
    public decimal? EstimatedCost { get; set; }

    [MaxLength(200)]
    public string? ResolutionMethod { get; set; }
}

public class UpdateMaintenanceDto
{
    [MaxLength(30)]
    public string? Status { get; set; }

    [Range(typeof(decimal), "0.01", "1000000")]
    public decimal? EstimatedCost { get; set; }

    [MaxLength(200)]
    public string? ResolutionMethod { get; set; }
}

public class ResolveMaintenanceInternalDto
{
    [Range(1, int.MaxValue)]
    public int ServiceOrderId { get; set; }

    [MaxLength(500)]
    public string? Description { get; set; }

    [MaxLength(200)]
    public string? ResolutionMethod { get; set; }

    public bool MarkResolved { get; set; } = true;
}

public class ResolveMaintenanceExternalDto
{
    [Range(typeof(decimal), "0.01", "1000000")]
    public decimal Amount { get; set; }

    [Required, MaxLength(500)]
    public string Description { get; set; } = string.Empty;

    [MaxLength(200)]
    public string? ResolutionMethod { get; set; }

    public bool MarkResolved { get; set; } = true;
}

public class MaintenanceLeaseOptionDto
{
    public int LeaseId { get; set; }
    public int PropertyId { get; set; }
    public string PropertyAddress { get; set; } = string.Empty;
    public string District { get; set; } = string.Empty;
    public string LandlordName { get; set; } = string.Empty;
    public string Status { get; set; } = string.Empty;
    public DateOnly StartDate { get; set; }
    public DateOnly EndDate { get; set; }
}

public class LinkableServiceOrderOptionDto
{
    public int OrderId { get; set; }
    public DateOnly OrderDate { get; set; }
    public string Status { get; set; } = string.Empty;
    public decimal TotalAmount { get; set; }
    public string PackageSummary { get; set; } = string.Empty;
    public int? MaintenanceReqId { get; set; }
}

public class MaintenanceRequestDto
{
    public int ReqId { get; set; }
    public int? LeaseId { get; set; }
    public int? PropertyId { get; set; }
    public string PropertyAddress { get; set; } = string.Empty;
    public string District { get; set; } = string.Empty;
    public int TenantId { get; set; }
    public string TenantName { get; set; } = string.Empty;
    public int? LandlordId { get; set; }
    public string LandlordName { get; set; } = string.Empty;
    public DateOnly RequestDate { get; set; }
    public string Description { get; set; } = string.Empty;
    public string Status { get; set; } = string.Empty;
    public string? ResolutionMethod { get; set; }
    public decimal? EstimatedCost { get; set; }
    public decimal? ActualCost { get; set; }
    public DateOnly? ResolvedDate { get; set; }
    public decimal RecordedExpense { get; set; }
    public int? ExpenseId { get; set; }
    public int? ServiceOrderId { get; set; }
    public int? FromDamageReportId { get; set; }
    public int? FromDamageItemNo { get; set; }
}

public class MaintenanceRequestDetailDto : MaintenanceRequestDto
{
    public DateOnly? ExpenseDate { get; set; }
    public string? ExpenseCategory { get; set; }
    public string? ExpenseDescription { get; set; }
    public string? ServiceOrderStatus { get; set; }
    public DateOnly? ServiceOrderDate { get; set; }
    public decimal? ServiceOrderTotal { get; set; }
    public List<string> ServiceOrderPackages { get; set; } = new();
    public string? DamageDescription { get; set; }
    public decimal? DamageCost { get; set; }
}

public class MaintenanceResolveResponseDto
{
    public string Message { get; set; } = string.Empty;
    public int ExpenseId { get; set; }
    public decimal RecordedAmount { get; set; }
    public MaintenanceRequestDetailDto Request { get; set; } = new();
}

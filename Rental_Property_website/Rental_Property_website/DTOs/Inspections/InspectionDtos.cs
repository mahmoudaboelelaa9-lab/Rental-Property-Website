using System.ComponentModel.DataAnnotations;
using Rental_Property_website.Validation;

namespace Rental_Property_website.DTOs.Inspections;

public class CreateInspectionReportDto
{
    [Range(1, int.MaxValue, ErrorMessage = "A valid lease must be selected.")]
    public int LeaseId { get; set; }

    public DateOnly? InspectionDate { get; set; }

    [MaxLength(500)]
    public string? Description { get; set; }
}

public class DamageRecordInputDto
{
    [Required(ErrorMessage = "Damage description is required."), TrimmedMinLength(3, ErrorMessage = "Damage description must be at least 3 characters."), MaxLength(300)]
    public string Description { get; set; } = string.Empty;

    [Range(typeof(decimal), "0.01", "1000000", ParseLimitsInInvariantCulture = true, ErrorMessage = "Damage cost must be between 0.01 and 1,000,000 EGP.")]
    public decimal Cost { get; set; }
}

public class FinalizeDepositSettlementDto
{
    [Range(0, 90, ErrorMessage = "Settlement invoice due days must be between 0 and 90.")]
    public int DueDays { get; set; } = 7;
}

public class EligibleInspectionLeaseDto
{
    public int LeaseId { get; set; }
    public int PropertyId { get; set; }
    public string PropertyAddress { get; set; } = string.Empty;
    public string District { get; set; } = string.Empty;
    public int TenantId { get; set; }
    public string TenantName { get; set; } = string.Empty;
    public DateOnly StartDate { get; set; }
    public DateOnly EndDate { get; set; }
    public decimal SecurityDeposit { get; set; }
    public string Status { get; set; } = string.Empty;
}

public class DamageRecordDto
{
    public int ReportId { get; set; }
    public int ItemNo { get; set; }
    public string Description { get; set; } = string.Empty;
    public decimal Cost { get; set; }
    public int? MaintenanceReqId { get; set; }
    public string? MaintenanceStatus { get; set; }
}

public class InspectionReportListItemDto
{
    public int ReportId { get; set; }
    public int LeaseId { get; set; }
    public int PropertyId { get; set; }
    public string PropertyAddress { get; set; } = string.Empty;
    public string District { get; set; } = string.Empty;
    public int TenantId { get; set; }
    public string TenantName { get; set; } = string.Empty;
    public int LandlordId { get; set; }
    public string LandlordName { get; set; } = string.Empty;
    public DateOnly InspectionDate { get; set; }
    public string? Description { get; set; }
    public decimal SecurityDeposit { get; set; }
    public int DamageCount { get; set; }
    public decimal TotalDamages { get; set; }
    public decimal DepositToReturnToTenant { get; set; }
    public decimal BalanceBilledToTenant { get; set; }
    public int? SettlementInvoiceId { get; set; }
    public string? SettlementInvoiceStatus { get; set; }
    public bool IsFinalized { get; set; }
}

public class InspectionReportDetailDto : InspectionReportListItemDto
{
    public string LeaseStatus { get; set; } = string.Empty;
    public DateOnly LeaseStartDate { get; set; }
    public DateOnly LeaseEndDate { get; set; }
    public List<DamageRecordDto> Damages { get; set; } = new();
}

public class DepositSettlementSpRowDto
{
    public int ReportId { get; set; }
    public int LeaseId { get; set; }
    public decimal SecurityDeposit { get; set; }
    public decimal TotalDamages { get; set; }
    public decimal DepositToReturnToTenant { get; set; }
    public decimal BalanceBilledToTenant { get; set; }
    public int? SettlementInvoiceId { get; set; }
    public int? RefundExpenseId { get; set; }
}

public class DepositSettlementResultDto
{
    public string Message { get; set; } = string.Empty;
    public int ReportId { get; set; }
    public int LeaseId { get; set; }
    public decimal SecurityDeposit { get; set; }
    public decimal TotalDamages { get; set; }
    public decimal DepositToReturnToTenant { get; set; }
    public decimal BalanceBilledToTenant { get; set; }
    public int? SettlementInvoiceId { get; set; }
    public bool InvoiceCreated { get; set; }
    public int? RefundExpenseId { get; set; }
    public bool RefundExpenseCreated { get; set; }
}

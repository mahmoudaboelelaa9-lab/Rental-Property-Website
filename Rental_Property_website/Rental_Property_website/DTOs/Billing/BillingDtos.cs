using System.ComponentModel.DataAnnotations;
using Rental_Property_website.Validation;

namespace Rental_Property_website.DTOs.Billing;

public class PayInvoiceDto
{
    [Range(typeof(decimal), "0.01", "1000000", ParseLimitsInInvariantCulture = true, ErrorMessage = "Payment amount must be between 0.01 and 1,000,000 EGP.")]
    public decimal AmountPaid { get; set; }

    [Required(ErrorMessage = "Payment method is required."), MaxLength(30)]
    [AllowedStringValues("Bank Transfer", "Credit Card", "Debit Card", "Cash", "Digital Wallet", ErrorMessage = "Invalid payment method. Allowed: Bank Transfer, Credit Card, Debit Card, Cash, Digital Wallet.")]
    public string Method { get; set; } = string.Empty;
}

public class AdjustInvoiceDto
{
    [Required]
    [NotZeroDecimal(ErrorMessage = "Adjustment amount cannot be zero.")]
    [Range(typeof(decimal), "-1000000", "1000000", ParseLimitsInInvariantCulture = true, ErrorMessage = "Adjustment amount must be between -1,000,000 and 1,000,000 EGP.")]
    public decimal AdjustmentAmount { get; set; }

    [Required(ErrorMessage = "A reason is required for every invoice adjustment."), TrimmedMinLength(3, ErrorMessage = "Adjustment reason must be at least 3 characters."), MaxLength(300)]
    public string Reason { get; set; } = string.Empty;

    [Range(1, int.MaxValue, ErrorMessage = "Invalid complaint ID.")]
    public int? ComplaintId { get; set; }
}

public class UpdateInvoiceStatusDto
{
    [Required(ErrorMessage = "Invoice status is required."), MaxLength(30)]
    [AllowedStringValues("Unpaid", "Paid", "Partially Paid", "Overdue", "Cancelled", ErrorMessage = "Invalid invoice status. Allowed: Unpaid, Paid, Partially Paid, Overdue, Cancelled.")]
    public string Status { get; set; } = string.Empty;
}

public class TenantInvoiceItemDto
{
    public int InvoiceId { get; set; }
    public int LeaseId { get; set; }
    public int PropertyId { get; set; }
    public string PropertyAddress { get; set; } = string.Empty;
    public string District { get; set; } = string.Empty;
    public string LandlordName { get; set; } = string.Empty;
    public DateOnly IssueDate { get; set; }
    public DateOnly DueDate { get; set; }
    public string Type { get; set; } = string.Empty;
    public string Status { get; set; } = string.Empty;
    public decimal OriginalAmount { get; set; }
    public decimal AdjustmentTotal { get; set; }
    public decimal AmountToPay { get; set; }
    public decimal PaidAmount { get; set; }
    public decimal BalanceDue { get; set; }
    public string? AdjustmentNotes { get; set; }
}

public class InvoicePaymentItemDto
{
    public int PaymentId { get; set; }
    public string? TransactionRef { get; set; }
    public DateOnly PaymentDate { get; set; }
    public decimal AmountPaid { get; set; }
    public string Method { get; set; } = string.Empty;
    public string Status { get; set; } = string.Empty;
}

public class InvoicePenaltyAuditDto
{
    public int PenaltyId { get; set; }
    public string Type { get; set; } = string.Empty;
    public decimal Amount { get; set; }
    public string? Reason { get; set; }
    public string Source { get; set; } = string.Empty;
    public DateTime IssuedAt { get; set; }
    public string AdminName { get; set; } = string.Empty;
    public int? ComplaintId { get; set; }
}

public class InvoiceDetailDto
{
    public int InvoiceId { get; set; }
    public int LeaseId { get; set; }
    public int PropertyId { get; set; }
    public string PropertyAddress { get; set; } = string.Empty;
    public string District { get; set; } = string.Empty;
    public int TenantId { get; set; }
    public string TenantName { get; set; } = string.Empty;
    public int LandlordId { get; set; }
    public string LandlordName { get; set; } = string.Empty;
    public DateOnly IssueDate { get; set; }
    public DateOnly DueDate { get; set; }
    public string Type { get; set; } = string.Empty;
    public string Status { get; set; } = string.Empty;
    public decimal OriginalAmount { get; set; }
    public decimal AdjustmentTotal { get; set; }
    public decimal AmountToPay { get; set; }
    public decimal PaidAmount { get; set; }
    public decimal BalanceDue { get; set; }
    public string? AdjustmentNotes { get; set; }
    public DateTime? LastAdjustedAt { get; set; }
    public string? LastAdjustedByName { get; set; }
    public List<InvoicePaymentItemDto> Payments { get; set; } = new();
    public List<InvoicePenaltyAuditDto> Penalties { get; set; } = new();
}

public class PayInvoiceResponseDto
{
    public string Message { get; set; } = string.Empty;
    public InvoicePaymentItemDto Payment { get; set; } = new();
    public InvoiceDetailDto Invoice { get; set; } = new();
}

public class LandlordPaymentItemDto
{
    public int PaymentId { get; set; }
    public int InvoiceId { get; set; }
    public int LeaseId { get; set; }
    public int PropertyId { get; set; }
    public string PropertyAddress { get; set; } = string.Empty;
    public string District { get; set; } = string.Empty;
    public int TenantId { get; set; }
    public string TenantName { get; set; } = string.Empty;
    public string InvoiceType { get; set; } = string.Empty;
    public DateOnly PaymentDate { get; set; }
    public string Method { get; set; } = string.Empty;
    public string? TransactionRef { get; set; }
    public decimal AmountPaid { get; set; }
    public string Status { get; set; } = string.Empty;
}

public class LandlordOverdueItemDto
{
    public int InvoiceId { get; set; }
    public int LeaseId { get; set; }
    public int PropertyId { get; set; }
    public string PropertyAddress { get; set; } = string.Empty;
    public string District { get; set; } = string.Empty;
    public int TenantId { get; set; }
    public string TenantName { get; set; } = string.Empty;
    public string? TenantPhone { get; set; }
    public string Type { get; set; } = string.Empty;
    public string Status { get; set; } = string.Empty;
    public DateOnly IssueDate { get; set; }
    public DateOnly DueDate { get; set; }
    public int DaysOverdue { get; set; }
    public decimal AmountToPay { get; set; }
    public decimal PaidAmount { get; set; }
    public decimal BalanceDue { get; set; }
}

public class AdminInvoiceItemDto
{
    public int InvoiceId { get; set; }
    public int LeaseId { get; set; }
    public int PropertyId { get; set; }
    public string PropertyAddress { get; set; } = string.Empty;
    public string District { get; set; } = string.Empty;
    public int TenantId { get; set; }
    public string TenantName { get; set; } = string.Empty;
    public string TenantUserName { get; set; } = string.Empty;
    public string LandlordName { get; set; } = string.Empty;
    public string LandlordUserName { get; set; } = string.Empty;
    public DateOnly IssueDate { get; set; }
    public DateOnly DueDate { get; set; }
    public string Type { get; set; } = string.Empty;
    public string Status { get; set; } = string.Empty;
    public decimal OriginalAmount { get; set; }
    public decimal AdjustmentTotal { get; set; }
    public decimal AmountToPay { get; set; }
    public decimal PaidAmount { get; set; }
    public decimal BalanceDue { get; set; }
    public string? AdjustmentNotes { get; set; }
    public DateTime? LastAdjustedAt { get; set; }
    public string? LastAdjustedByName { get; set; }
}

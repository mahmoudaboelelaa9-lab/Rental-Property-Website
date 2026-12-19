using System.ComponentModel.DataAnnotations;

namespace Rental_Property_website.DTOs.Governance;

// === COMPLAINTS ===

public class CreateComplaintDto
{
    [Range(1, int.MaxValue, ErrorMessage = "Please select a valid lease.")]
    public int LeaseId { get; set; }

    [Required, MinLength(5), MaxLength(500)]
    public string Description { get; set; } = string.Empty;
}

public class UpdateComplaintStatusDto
{
    [Required, MaxLength(30)]
    public string Status { get; set; } = string.Empty;
}

public class ComplaintLeaseOptionDto
{
    public int LeaseId { get; set; }
    public int PropertyId { get; set; }
    public string PropertyAddress { get; set; } = string.Empty;
    public string District { get; set; } = string.Empty;
    public DateOnly StartDate { get; set; }
    public DateOnly EndDate { get; set; }
    public string LeaseStatus { get; set; } = string.Empty;
    public string CounterpartyName { get; set; } = string.Empty;
    public string CounterpartyRole { get; set; } = string.Empty;
}

public class ComplaintItemDto
{
    public int ComplaintId { get; set; }
    public int LeaseId { get; set; }
    public int PropertyId { get; set; }
    public string PropertyAddress { get; set; } = string.Empty;
    public string District { get; set; } = string.Empty;
    public DateOnly LeaseStartDate { get; set; }
    public DateOnly LeaseEndDate { get; set; }
    public int TenantId { get; set; }
    public string TenantName { get; set; } = string.Empty;
    public string TenantUserName { get; set; } = string.Empty;
    public int LandlordId { get; set; }
    public string LandlordName { get; set; } = string.Empty;
    public string LandlordUserName { get; set; } = string.Empty;
    public int? AdminId { get; set; }
    public string? AdminName { get; set; }
    public string FiledBy { get; set; } = string.Empty;
    public string FiledByName { get; set; } = string.Empty;
    public string AgainstName { get; set; } = string.Empty;
    public string AgainstRole { get; set; } = string.Empty;
    public string? Direction { get; set; }
    public string Description { get; set; } = string.Empty;
    public string Status { get; set; } = string.Empty;
    public DateTime CreatedAt { get; set; }
    public DateTime? ResolvedAt { get; set; }
    public int PenaltyCount { get; set; }
}

// === PENALTIES ===

public class CreatePenaltyDto
{
    public int? ComplaintId { get; set; }

    /// <summary>
    /// Target Tenant or Landlord UserId. May also be supplied via TenantId or LandlordId.
    /// </summary>
    public int? RecipientUserId { get; set; }

    public int? TenantId { get; set; }

    public int? LandlordId { get; set; }

    [Required, MaxLength(20)]
    public string Type { get; set; } = "Addition";

    /// <summary>
    /// Single unified amount field:
    /// 0 for non-financial Penalty Only records; 0.01..1,000,000 for financial penalties and invoice/expense actions.
    /// </summary>
    [Range(0, 1000000, ErrorMessage = "Penalty amount must be between 0 and 1,000,000 EGP.")]
    public decimal Amount { get; set; }

    [Required, MinLength(3), MaxLength(300)]
    public string Reason { get; set; } = string.Empty;

    /// <summary>
    /// Optional complaint-linked financial action:
    /// "None" (default — Penalty Only, Amount = 0 on complaint-linked penalties),
    /// "DecreaseTenantInvoice" (allowed ONLY when complaint was filed by Tenant against Landlord),
    /// "LandlordExpense" (allowed ONLY when complaint was filed by Tenant against Landlord — logs under Landlord Expenses 'Other'),
    /// "AddTenantInvoice" (allowed ONLY when complaint was filed by Landlord against Tenant).
    /// </summary>
    [MaxLength(30)]
    public string InvoiceAction { get; set; } = "None";

    /// <summary>
    /// Case 1A (DecreaseTenantInvoice): target unpaid/partially-paid invoice belonging to the complainant Tenant.
    /// </summary>
    public int? TargetInvoiceId { get; set; }

    /// <summary>
    /// Case 2 (AddTenantInvoice): optional explicit due date (defaults to today + DueDays when omitted).
    /// </summary>
    public DateOnly? NewInvoiceDueDate { get; set; }

    [Range(0, 365, ErrorMessage = "Due days must be between 0 and 365.")]
    public int DueDays { get; set; } = 7;

    /// <summary>
    /// Case 2 (AddTenantInvoice): optional short invoice description/note (defaults cleanly to Reason when omitted).
    /// </summary>
    [MaxLength(200)]
    public string? NewInvoiceDescription { get; set; }
}

public class PenaltyItemDto
{
    public int PenaltyId { get; set; }
    public int? ComplaintId { get; set; }
    public string? ComplaintSummary { get; set; }
    public int? InvoiceId { get; set; }
    public string? InvoiceSummary { get; set; }
    public int? TenantId { get; set; }
    public int? LandlordId { get; set; }
    public int RecipientUserId { get; set; }
    public string RecipientName { get; set; } = string.Empty;
    public string RecipientRole { get; set; } = string.Empty;
    public int AdminId { get; set; }
    public string AdminName { get; set; } = string.Empty;
    public string Source { get; set; } = string.Empty;
    public string Type { get; set; } = string.Empty;
    public decimal Amount { get; set; }
    public string? Reason { get; set; }
    public DateTime IssuedAt { get; set; }
    public DateTime? BanStartAt { get; set; }
    public DateTime? BanEndAt { get; set; }
    public bool IsPermanentBan { get; set; }
    public string? BanStatus { get; set; }
    public DateTime? BanLiftedAt { get; set; }
    public string? BanLiftedByName { get; set; }
    public int? ExpenseId { get; set; }
    public string? ExpenseCategory { get; set; }
}

public class TenantPenaltyInvoiceOptionDto
{
    public int InvoiceId { get; set; }
    public int LeaseId { get; set; }
    public string PropertyAddress { get; set; } = string.Empty;
    public string District { get; set; } = string.Empty;
    public string Type { get; set; } = string.Empty;
    public string Status { get; set; } = string.Empty;
    public DateOnly IssueDate { get; set; }
    public DateOnly DueDate { get; set; }
    public decimal AmountToPay { get; set; }
    public decimal PaidAmount { get; set; }
    public decimal BalanceDue { get; set; }
}

public class TenantPenaltyLeaseOptionDto
{
    public int LeaseId { get; set; }
    public string PropertyAddress { get; set; } = string.Empty;
    public string District { get; set; } = string.Empty;
    public string Status { get; set; } = string.Empty;
    public DateOnly StartDate { get; set; }
    public DateOnly EndDate { get; set; }
}

public class TenantPenaltyTargetsDto
{
    public int TenantId { get; set; }
    public string TenantName { get; set; } = string.Empty;
    public List<TenantPenaltyInvoiceOptionDto> Invoices { get; set; } = new();
    public List<TenantPenaltyLeaseOptionDto> Leases { get; set; } = new();
}

// === BANS ===

public class IssueBanDto
{
    [Range(1, int.MaxValue, ErrorMessage = "Please select a valid user.")]
    public int UserId { get; set; }

    public bool IsPermanentBan { get; set; }

    public DateTime? BanEndAt { get; set; }

    [Required, MinLength(3), MaxLength(300)]
    public string Reason { get; set; } = string.Empty;

    public int? ComplaintId { get; set; }
}

public class BanRecordDto
{
    public int PenaltyId { get; set; }
    public int UserId { get; set; }
    public string UserFullName { get; set; } = string.Empty;
    public string UserName { get; set; } = string.Empty;
    public string Email { get; set; } = string.Empty;
    public string UserRole { get; set; } = string.Empty;
    public string AccountStatus { get; set; } = string.Empty;
    public bool IsCurrentlyBanned { get; set; }
    public string? Reason { get; set; }
    public string Source { get; set; } = string.Empty;
    public int? ComplaintId { get; set; }
    public string? ComplaintSummary { get; set; }
    public int AdminId { get; set; }
    public string AdminName { get; set; } = string.Empty;
    public DateTime IssuedAt { get; set; }
    public DateTime? BanStartAt { get; set; }
    public DateTime? BanEndAt { get; set; }
    public bool IsPermanentBan { get; set; }
    public string? BanStatus { get; set; }
    public DateTime? BanLiftedAt { get; set; }
    public string? BanLiftedByName { get; set; }
    public int PriorPenaltyCount { get; set; }
}

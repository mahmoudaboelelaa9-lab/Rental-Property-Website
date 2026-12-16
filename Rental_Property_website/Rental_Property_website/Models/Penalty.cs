using System;
using System.Collections.Generic;

namespace Rental_Property_website.Models;

public partial class Penalty
{
    public int PenaltyId { get; set; }

    public int? ComplaintId { get; set; }

    public int? InvoiceId { get; set; }

    public int? TenantId { get; set; }

    public int? LandlordId { get; set; }

    public string Type { get; set; } = null!;

    public decimal Amount { get; set; }

    public string? Reason { get; set; }

    public DateTime IssuedAt { get; set; }

    public int AdminId { get; set; }

    public DateTime? BanStartAt { get; set; }

    public DateTime? BanEndAt { get; set; }

    public bool IsPermanentBan { get; set; }

    public string? BanStatus { get; set; }

    public DateTime? BanLiftedAt { get; set; }

    public int? BanLiftedBy { get; set; }

    public string Source { get; set; } = null!;

    public virtual Admin Admin { get; set; } = null!;

    public virtual Admin? BanLiftedByNavigation { get; set; }

    public virtual Complaint? Complaint { get; set; }

    public virtual Expense? Expense { get; set; }

    public virtual Invoice? Invoice { get; set; }

    public virtual Landlord? Landlord { get; set; }

    public virtual Tenant? Tenant { get; set; }
}

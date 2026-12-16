using System;
using System.Collections.Generic;

namespace Rental_Property_website.Models;

public partial class Invoice
{
    public int InvoiceId { get; set; }

    public int LeaseId { get; set; }

    public DateOnly IssueDate { get; set; }

    public DateOnly DueDate { get; set; }

    public decimal AmountToPay { get; set; }

    public string Type { get; set; } = null!;

    public string Status { get; set; } = null!;

    public decimal? OriginalAmount { get; set; }

    public decimal AdjustmentTotal { get; set; }

    public int? LastAdjustedBy { get; set; }

    public DateTime? LastAdjustedAt { get; set; }

    public string? AdjustmentNotes { get; set; }

    public virtual InspectionReport? InspectionReport { get; set; }

    public virtual Admin? LastAdjustedByNavigation { get; set; }

    public virtual LeaseContract Lease { get; set; } = null!;

    public virtual ICollection<Penalty> Penalties { get; set; } = new List<Penalty>();

    public virtual ICollection<RentPayment> RentPayments { get; set; } = new List<RentPayment>();
}

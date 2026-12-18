using System;
using System.Collections.Generic;

namespace Rental_Property_website.Models;

public partial class InspectionReport
{
    public int ReportId { get; set; }

    public int LeaseId { get; set; }

    public int? InvoiceId { get; set; }

    public DateOnly InspectionDate { get; set; }

    public string? Description { get; set; }

    public bool IsFinalized { get; set; }

    public virtual ICollection<DamageRecord> DamageRecords { get; set; } = new List<DamageRecord>();

    public virtual Invoice? Invoice { get; set; }

    public virtual LeaseContract Lease { get; set; } = null!;
}

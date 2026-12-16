using System;
using System.Collections.Generic;

namespace Rental_Property_website.Models;

public partial class MaintenanceRequest
{
    public int ReqId { get; set; }

    public int TenantId { get; set; }

    public int? ReportId { get; set; }

    public int? ItemNo { get; set; }

    public DateOnly RequestDate { get; set; }

    public string Description { get; set; } = null!;

    public string Status { get; set; } = null!;

    public string? ResolutionMethod { get; set; }

    public int? LeaseId { get; set; }

    public decimal? EstimatedCost { get; set; }

    public decimal? ActualCost { get; set; }

    public DateOnly? ResolvedDate { get; set; }

    public virtual DamageRecord? DamageRecord { get; set; }

    public virtual Expense? Expense { get; set; }

    public virtual LeaseContract? Lease { get; set; }

    public virtual ServiceOrder? ServiceOrder { get; set; }

    public virtual Tenant Tenant { get; set; } = null!;
}

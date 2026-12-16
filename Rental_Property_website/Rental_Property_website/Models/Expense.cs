using System;
using System.Collections.Generic;

namespace Rental_Property_website.Models;

public partial class Expense
{
    public int ExpenseId { get; set; }

    public int? OrderId { get; set; }

    public int? MaintenanceReqId { get; set; }

    public DateOnly ExpenseDate { get; set; }

    public decimal Amount { get; set; }

    public string? Description { get; set; }

    public int LandlordId { get; set; }

    public string Category { get; set; } = "Other";

    public int? PenaltyId { get; set; }

    public virtual Landlord Landlord { get; set; } = null!;

    public virtual MaintenanceRequest? MaintenanceReq { get; set; }

    public virtual ServiceOrder? Order { get; set; }

    public virtual Penalty? Penalty { get; set; }
}

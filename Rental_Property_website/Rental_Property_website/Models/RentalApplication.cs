using System;
using System.Collections.Generic;

namespace Rental_Property_website.Models;

public partial class RentalApplication
{
    public int ApplicationId { get; set; }

    public int TenantId { get; set; }

    public int PropertyId { get; set; }

    public DateOnly ApplicationDate { get; set; }

    public DateOnly? MoveInDate { get; set; }

    public decimal? MonthlyRent { get; set; }

    public string Status { get; set; } = null!;

    public string? Notes { get; set; }

    public virtual LeaseContract? LeaseContract { get; set; }

    public virtual RentalProperty Property { get; set; } = null!;

    public virtual Tenant Tenant { get; set; } = null!;
}

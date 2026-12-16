using System;
using System.Collections.Generic;

namespace Rental_Property_website.Models;

public partial class Landlord
{
    public int UserId { get; set; }

    public virtual ICollection<Expense> Expenses { get; set; } = new List<Expense>();

    public virtual ICollection<LandlordReview> LandlordReviews { get; set; } = new List<LandlordReview>();

    public virtual ICollection<Penalty> Penalties { get; set; } = new List<Penalty>();

    public virtual ICollection<RentalProperty> RentalProperties { get; set; } = new List<RentalProperty>();

    public virtual ICollection<ServiceOrder> ServiceOrders { get; set; } = new List<ServiceOrder>();

    public virtual ICollection<TenantReview> TenantReviews { get; set; } = new List<TenantReview>();

    public virtual User User { get; set; } = null!;
}

using System;
using System.Collections.Generic;

namespace Rental_Property_website.Models;

public partial class Tenant
{
    public int UserId { get; set; }

    public virtual ICollection<LandlordReview> LandlordReviews { get; set; } = new List<LandlordReview>();

    public virtual ICollection<Penalty> Penalties { get; set; } = new List<Penalty>();

    public virtual ICollection<PropertyReview> PropertyReviews { get; set; } = new List<PropertyReview>();

    public virtual ICollection<PropertyViewing> PropertyViewings { get; set; } = new List<PropertyViewing>();

    public virtual ICollection<RentalApplication> RentalApplications { get; set; } = new List<RentalApplication>();

    public virtual ICollection<TenantReview> TenantReviews { get; set; } = new List<TenantReview>();

    public virtual User User { get; set; } = null!;
}

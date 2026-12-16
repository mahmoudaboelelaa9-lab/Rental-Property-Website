using System;
using System.Collections.Generic;

namespace Rental_Property_website.Models;

public partial class Admin
{
    public int UserId { get; set; }

    public virtual ICollection<Invoice> AdjustedInvoices { get; set; } = new List<Invoice>();

    public virtual ICollection<Complaint> Complaints { get; set; } = new List<Complaint>();

    public virtual ICollection<Penalty> IssuedPenalties { get; set; } = new List<Penalty>();

    public virtual ICollection<Penalty> LiftedBanPenalties { get; set; } = new List<Penalty>();

    public virtual ICollection<RentalProperty> RentalProperties { get; set; } = new List<RentalProperty>();

    public virtual ICollection<ServicePackage> ServicePackages { get; set; } = new List<ServicePackage>();

    public virtual User User { get; set; } = null!;
}

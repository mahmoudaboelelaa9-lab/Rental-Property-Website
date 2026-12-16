using System;
using System.Collections.Generic;

namespace Rental_Property_website.Models;

public partial class LeaseContract
{
    public int LeaseId { get; set; }

    public int ApplicationId { get; set; }

    public DateOnly StartDate { get; set; }

    public DateOnly EndDate { get; set; }

    public decimal? SecurityDeposit { get; set; }

    public string? TermsAndConditions { get; set; }

    public string Status { get; set; } = null!;

    public virtual RentalApplication Application { get; set; } = null!;

    public virtual ICollection<Complaint> Complaints { get; set; } = new List<Complaint>();

    public virtual InspectionReport? InspectionReport { get; set; }

    public virtual ICollection<Invoice> Invoices { get; set; } = new List<Invoice>();

    public virtual ICollection<LeaseOccupant> LeaseOccupants { get; set; } = new List<LeaseOccupant>();

    public virtual ICollection<MaintenanceRequest> MaintenanceRequests { get; set; } = new List<MaintenanceRequest>();
}

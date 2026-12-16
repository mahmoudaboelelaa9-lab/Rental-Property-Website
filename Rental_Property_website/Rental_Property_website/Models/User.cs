using System;
using System.Collections.Generic;

namespace Rental_Property_website.Models;

public partial class User
{
    public int UserId { get; set; }

    public string Fname { get; set; } = null!;

    public string Lname { get; set; } = null!;

    public string UserName { get; set; } = null!;

    public string Email { get; set; } = null!;

    public string Password { get; set; } = null!;

    public string? Phone { get; set; }

    public DateOnly? DateOfBirth { get; set; }

    public string AccountStatus { get; set; } = "Active";

    public bool IsBanned { get; set; }

    public DateTime? BanEndAt { get; set; }

    public bool IsPermanentBan { get; set; }

    public virtual Admin? Admin { get; set; }

    public virtual Landlord? Landlord { get; set; }

    public virtual Tenant? Tenant { get; set; }
}

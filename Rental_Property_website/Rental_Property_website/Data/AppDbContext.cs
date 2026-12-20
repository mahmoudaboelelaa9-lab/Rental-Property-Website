using System;
using System.Collections.Generic;
using Microsoft.EntityFrameworkCore;
using Rental_Property_website.Models;

namespace Rental_Property_website.Data;

public partial class AppDbContext : DbContext
{
    public AppDbContext(DbContextOptions<AppDbContext> options)
        : base(options)
    {
    }

    public virtual DbSet<Admin> Admins { get; set; }

    public virtual DbSet<Amenity> Amenities { get; set; }

    public virtual DbSet<Complaint> Complaints { get; set; }

    public virtual DbSet<DamageRecord> DamageRecords { get; set; }

    public virtual DbSet<Expense> Expenses { get; set; }

    public virtual DbSet<InspectionReport> InspectionReports { get; set; }

    public virtual DbSet<Invoice> Invoices { get; set; }

    public virtual DbSet<Landlord> Landlords { get; set; }

    public virtual DbSet<LandlordReview> LandlordReviews { get; set; }

    public virtual DbSet<LeaseContract> LeaseContracts { get; set; }

    public virtual DbSet<LeaseOccupant> LeaseOccupants { get; set; }

    public virtual DbSet<MaintenanceRequest> MaintenanceRequests { get; set; }

    public virtual DbSet<OrderItem> OrderItems { get; set; }

    public virtual DbSet<Penalty> Penalties { get; set; }

    public virtual DbSet<PropertyReview> PropertyReviews { get; set; }

    public virtual DbSet<PropertyViewing> PropertyViewings { get; set; }

    public virtual DbSet<RentPayment> RentPayments { get; set; }

    public virtual DbSet<RentalApplication> RentalApplications { get; set; }

    public virtual DbSet<RentalProperty> RentalProperties { get; set; }

    public virtual DbSet<ServiceOrder> ServiceOrders { get; set; }

    public virtual DbSet<ServicePackage> ServicePackages { get; set; }

    public virtual DbSet<Tenant> Tenants { get; set; }

    public virtual DbSet<TenantReview> TenantReviews { get; set; }

    public virtual DbSet<User> Users { get; set; }

    public virtual DbSet<VwLandlordRating> VwLandlordRatings { get; set; }

    public virtual DbSet<VwRentalPropertyRating> VwRentalPropertyRatings { get; set; }

    public virtual DbSet<VwTenantRating> VwTenantRatings { get; set; }

    protected override void OnModelCreating(ModelBuilder modelBuilder)
    {
        modelBuilder.Entity<Admin>(entity =>
        {
            entity.HasKey(e => e.UserId);
            entity.ToTable("Admin");

            entity.Property(e => e.UserId)
                .ValueGeneratedNever()
                .HasColumnName("User_ID");

            entity.HasOne(d => d.User).WithOne(p => p.Admin)
                .HasForeignKey<Admin>(d => d.UserId)
                .OnDelete(DeleteBehavior.ClientSetNull)
                .HasConstraintName("FK_Admin_Users");
        });

        modelBuilder.Entity<Amenity>(entity =>
        {
            entity.ToTable("Amenity");
            entity.HasIndex(e => e.Name, "UQ_Amenity_Name").IsUnique();

            entity.Property(e => e.AmenityId).HasColumnName("Amenity_ID");
            entity.Property(e => e.Description).HasMaxLength(300);
            entity.Property(e => e.Name).HasMaxLength(100);
        });

        modelBuilder.Entity<Complaint>(entity =>
        {
            entity.ToTable("Complaint", tb =>
            {
                tb.HasCheckConstraint("CK_Complaint_FiledBy", "([Filed_By]=N'Landlord' OR [Filed_By]=N'Tenant')");
                tb.HasCheckConstraint("CK_Complaint_Resolution", "([Resolved_At] IS NULL OR [Admin_ID] IS NOT NULL AND [Resolved_At]>=[Created_At])");
                tb.HasCheckConstraint("CK_Complaint_Status", "([Status]=N'Dismissed' OR [Status]=N'Resolved' OR [Status]=N'In Progress' OR [Status]=N'Open')");
            });

            entity.Property(e => e.ComplaintId).HasColumnName("Complaint_ID");
            entity.Property(e => e.AdminId).HasColumnName("Admin_ID");
            entity.Property(e => e.CreatedAt)
                .HasPrecision(0)
                .HasDefaultValueSql("(sysdatetime())")
                .HasColumnName("Created_At");
            entity.Property(e => e.Description).HasMaxLength(500);
            entity.Property(e => e.FiledBy)
                .HasMaxLength(20)
                .HasColumnName("Filed_By");
            entity.Property(e => e.LeaseId)
                .HasColumnName("Lease_ID")
                .IsRequired();
            entity.Property(e => e.ResolvedAt)
                .HasPrecision(0)
                .HasColumnName("Resolved_At");
            entity.Property(e => e.Status)
                .HasMaxLength(30)
                .HasDefaultValue("Open");

            entity.HasOne(d => d.Admin).WithMany(p => p.Complaints)
                .HasForeignKey(d => d.AdminId)
                .OnDelete(DeleteBehavior.ClientSetNull)
                .HasConstraintName("FK_Complaint_Admin");

            entity.HasOne(d => d.Lease).WithMany(p => p.Complaints)
                .HasForeignKey(d => d.LeaseId)
                .OnDelete(DeleteBehavior.ClientSetNull)
                .HasConstraintName("FK_Complaint_Lease");
        });

        modelBuilder.Entity<DamageRecord>(entity =>
        {
            entity.HasKey(e => new { e.ReportId, e.ItemNo });
            entity.ToTable("Damage_Record", tb =>
            {
                tb.HasCheckConstraint("CK_Damage_Record_Cost", "([Cost] IS NULL OR [Cost]>=(0))");
                tb.HasCheckConstraint("CK_Damage_Record_ItemNo", "([Item_No]>(0))");
            });

            entity.Property(e => e.ReportId).HasColumnName("Report_ID");
            entity.Property(e => e.ItemNo).HasColumnName("Item_No");
            entity.Property(e => e.Cost).HasColumnType("decimal(12, 2)");
            entity.Property(e => e.Description).HasMaxLength(300);

            entity.HasOne(d => d.Report).WithMany(p => p.DamageRecords)
                .HasForeignKey(d => d.ReportId)
                .OnDelete(DeleteBehavior.Cascade)
                .HasConstraintName("FK_Damage_Record_Report");
        });

        modelBuilder.Entity<Expense>(entity =>
        {
            entity.ToTable("Expenses", tb =>
            {
                tb.HasTrigger("TR_Expenses_ValidateOwnership");
                tb.HasCheckConstraint("CK_Expenses_Amount", "([Amount]>(0))");
                tb.HasCheckConstraint("CK_Expenses_Category", "([Category]=N'Other' OR [Category]=N'Penalty' OR [Category]=N'Service Order' OR [Category]=N'Maintenance')");
                tb.HasCheckConstraint("CK_Expenses_Source", "([Order_ID] IS NOT NULL OR [Maintenance_Req_ID] IS NOT NULL OR [Penalty_ID] IS NOT NULL OR [Category]=N'Other')");
            });

            entity.HasIndex(e => e.MaintenanceReqId, "UQ_Expenses_MaintReq")
                .IsUnique()
                .HasFilter("([Maintenance_Req_ID] IS NOT NULL)");

            entity.HasIndex(e => e.OrderId, "UQ_Expenses_Order")
                .IsUnique()
                .HasFilter("([Order_ID] IS NOT NULL)");

            entity.HasIndex(e => e.PenaltyId, "UQ_Expenses_Penalty")
                .IsUnique()
                .HasFilter("([Penalty_ID] IS NOT NULL)");

            entity.HasIndex(e => new { e.LandlordId, e.ExpenseDate }, "IX_Expenses_Landlord");

            entity.Property(e => e.ExpenseId).HasColumnName("Expense_ID");
            entity.Property(e => e.Amount).HasColumnType("decimal(12, 2)");
            entity.Property(e => e.Category)
                .HasMaxLength(20)
                .HasDefaultValue("Other");
            entity.Property(e => e.Description).HasMaxLength(500);
            entity.Property(e => e.ExpenseDate)
                .HasDefaultValueSql("(CONVERT([date],getdate()))")
                .HasColumnName("Expense_Date");
            entity.Property(e => e.LandlordId).HasColumnName("Landlord_ID");
            entity.Property(e => e.MaintenanceReqId).HasColumnName("Maintenance_Req_ID");
            entity.Property(e => e.OrderId).HasColumnName("Order_ID");
            entity.Property(e => e.PenaltyId).HasColumnName("Penalty_ID");

            entity.HasOne(d => d.Landlord).WithMany(p => p.Expenses)
                .HasForeignKey(d => d.LandlordId)
                .OnDelete(DeleteBehavior.ClientSetNull)
                .HasConstraintName("FK_Expenses_Landlord");

            entity.HasOne(d => d.MaintenanceReq).WithOne(p => p.Expense)
                .HasForeignKey<Expense>(d => d.MaintenanceReqId)
                .OnDelete(DeleteBehavior.ClientSetNull)
                .HasConstraintName("FK_Expenses_MaintReq");

            entity.HasOne(d => d.Order).WithOne(p => p.Expense)
                .HasForeignKey<Expense>(d => d.OrderId)
                .OnDelete(DeleteBehavior.ClientSetNull)
                .HasConstraintName("FK_Expenses_Order");

            entity.HasOne(d => d.Penalty).WithOne(p => p.Expense)
                .HasForeignKey<Expense>(d => d.PenaltyId)
                .OnDelete(DeleteBehavior.ClientSetNull)
                .HasConstraintName("FK_Expenses_Penalty");
        });

        modelBuilder.Entity<InspectionReport>(entity =>
        {
            entity.HasKey(e => e.ReportId);
            entity.ToTable("Inspection_Report");

            entity.HasIndex(e => e.InvoiceId, "UQ_Inspection_Report_Invoice")
                .IsUnique()
                .HasFilter("([Invoice_ID] IS NOT NULL)");

            entity.HasIndex(e => e.LeaseId, "UQ_Inspection_Report_Lease").IsUnique();

            entity.Property(e => e.ReportId).HasColumnName("Report_ID");
            entity.Property(e => e.Description).HasMaxLength(500);
            entity.Property(e => e.InspectionDate)
                .HasDefaultValueSql("(CONVERT([date],getdate()))")
                .HasColumnName("Inspection_Date");
            entity.Property(e => e.InvoiceId).HasColumnName("Invoice_ID");
            entity.Property(e => e.LeaseId)
                .HasColumnName("Lease_ID")
                .IsRequired();

            entity.HasOne(d => d.Invoice).WithOne(p => p.InspectionReport)
                .HasForeignKey<InspectionReport>(d => d.InvoiceId)
                .OnDelete(DeleteBehavior.ClientSetNull)
                .HasConstraintName("FK_Inspection_Report_Invoice");

            entity.HasOne(d => d.Lease).WithOne(p => p.InspectionReport)
                .HasForeignKey<InspectionReport>(d => d.LeaseId)
                .OnDelete(DeleteBehavior.ClientSetNull)
                .HasConstraintName("FK_Inspection_Report_Lease");
        });

        modelBuilder.Entity<Invoice>(entity =>
        {
            entity.ToTable("Invoices", tb =>
            {
                tb.HasTrigger("TR_Invoices_Validate");
                tb.HasCheckConstraint("CK_Invoices_Amount", "([Amount_To_Pay]>=(0))");
                tb.HasCheckConstraint("CK_Invoices_Amount_Math", "([Original_Amount] IS NULL OR [Amount_To_Pay]=([Original_Amount]+[Adjustment_Total]))");
                tb.HasCheckConstraint("CK_Invoices_Dates", "([Due_Date]>=[Issue_Date])");
                tb.HasCheckConstraint("CK_Invoices_OriginalAmount", "([Original_Amount] IS NULL OR [Original_Amount]>=(0))");
                tb.HasCheckConstraint("CK_Invoices_Status", "([Status]=N'Cancelled' OR [Status]=N'Overdue' OR [Status]=N'Partially Paid' OR [Status]=N'Paid' OR [Status]=N'Unpaid')");
                tb.HasCheckConstraint("CK_Invoices_Type", "([Type]=N'Utility' OR [Type]=N'Inspection Settlement' OR [Type]=N'Penalty Adjustment' OR [Type]=N'Security Deposit' OR [Type]=N'Monthly Rent')");
            });

            entity.Property(e => e.InvoiceId).HasColumnName("Invoice_ID");
            entity.Property(e => e.AdjustmentNotes)
                .HasMaxLength(300)
                .HasColumnName("Adjustment_Notes");
            entity.Property(e => e.AdjustmentTotal)
                .HasDefaultValue(0m)
                .HasColumnType("decimal(12, 2)")
                .HasColumnName("Adjustment_Total");
            entity.Property(e => e.AmountToPay)
                .HasColumnType("decimal(12, 2)")
                .HasColumnName("Amount_To_Pay");
            entity.Property(e => e.DueDate).HasColumnName("Due_Date");
            entity.Property(e => e.IssueDate)
                .HasDefaultValueSql("(CONVERT([date],getdate()))")
                .HasColumnName("Issue_Date");
            entity.Property(e => e.LastAdjustedAt)
                .HasPrecision(0)
                .HasColumnName("Last_Adjusted_At");
            entity.Property(e => e.LastAdjustedBy).HasColumnName("Last_Adjusted_By");
            entity.Property(e => e.LeaseId)
                .HasColumnName("Lease_ID")
                .IsRequired();
            entity.Property(e => e.OriginalAmount)
                .HasColumnType("decimal(12, 2)")
                .HasColumnName("Original_Amount");
            entity.Property(e => e.Status)
                .HasMaxLength(30)
                .HasDefaultValue("Unpaid");
            entity.Property(e => e.Type).HasMaxLength(30);

            entity.HasOne(d => d.LastAdjustedByNavigation).WithMany(p => p.AdjustedInvoices)
                .HasForeignKey(d => d.LastAdjustedBy)
                .OnDelete(DeleteBehavior.ClientSetNull)
                .HasConstraintName("FK_Invoices_LastAdjustedBy");

            entity.HasOne(d => d.Lease).WithMany(p => p.Invoices)
                .HasForeignKey(d => d.LeaseId)
                .OnDelete(DeleteBehavior.ClientSetNull)
                .HasConstraintName("FK_Invoices_Lease");
        });

        modelBuilder.Entity<Landlord>(entity =>
        {
            entity.HasKey(e => e.UserId);
            entity.ToTable("Landlord");

            entity.Property(e => e.UserId)
                .ValueGeneratedNever()
                .HasColumnName("User_ID");

            entity.HasOne(d => d.User).WithOne(p => p.Landlord)
                .HasForeignKey<Landlord>(d => d.UserId)
                .OnDelete(DeleteBehavior.ClientSetNull)
                .HasConstraintName("FK_Landlord_Users");
        });

        modelBuilder.Entity<LandlordReview>(entity =>
        {
            entity.HasKey(e => new { e.TenantId, e.LandlordId });
            entity.ToTable("Landlord_Review", tb =>
            {
                tb.HasCheckConstraint("CK_Landlord_Review_Rate", "([Rate]>=(1) AND [Rate]<=(5))");
            });

            entity.Property(e => e.TenantId).HasColumnName("Tenant_ID");
            entity.Property(e => e.LandlordId).HasColumnName("Landlord_ID");
            entity.Property(e => e.Comment).HasMaxLength(500);
            entity.Property(e => e.CreatedAt)
                .HasPrecision(0)
                .HasDefaultValueSql("(sysdatetime())")
                .HasColumnName("Created_At");

            entity.HasOne(d => d.Landlord).WithMany(p => p.LandlordReviews)
                .HasForeignKey(d => d.LandlordId)
                .OnDelete(DeleteBehavior.ClientSetNull)
                .HasConstraintName("FK_Landlord_Review_Landlord");

            entity.HasOne(d => d.Tenant).WithMany(p => p.LandlordReviews)
                .HasForeignKey(d => d.TenantId)
                .OnDelete(DeleteBehavior.ClientSetNull)
                .HasConstraintName("FK_Landlord_Review_Tenant");
        });

        modelBuilder.Entity<LeaseContract>(entity =>
        {
            entity.HasKey(e => e.LeaseId);
            entity.ToTable("Lease_Contract", tb =>
            {
                tb.HasCheckConstraint("CK_Lease_Contract_Dates", "([End_Date]>[Start_Date])");
                tb.HasCheckConstraint("CK_Lease_Contract_Deposit", "([Security_Deposit] IS NULL OR [Security_Deposit]>=(0))");
                tb.HasCheckConstraint("CK_Lease_Contract_Status", "([Status]=N'Renewed' OR [Status]=N'Terminated' OR [Status]=N'Expired' OR [Status]=N'Active')");
            });

            entity.HasIndex(e => e.ApplicationId, "UQ_Lease_Contract_Application").IsUnique();

            entity.Property(e => e.LeaseId)
                .HasColumnName("Lease_ID")
                .IsRequired();
            entity.Property(e => e.ApplicationId).HasColumnName("Application_ID");
            entity.Property(e => e.EndDate).HasColumnName("End_Date");
            entity.Property(e => e.SecurityDeposit)
                .HasDefaultValue(0m)
                .HasColumnType("decimal(12, 2)")
                .HasColumnName("Security_Deposit");
            entity.Property(e => e.StartDate).HasColumnName("Start_Date");
            entity.Property(e => e.Status)
                .HasMaxLength(30)
                .HasDefaultValue("Active");
            entity.Property(e => e.TermsAndConditions)
                .HasMaxLength(1000)
                .HasColumnName("Terms_And_Conditions");

            entity.HasOne(d => d.Application).WithOne(p => p.LeaseContract)
                .HasForeignKey<LeaseContract>(d => d.ApplicationId)
                .OnDelete(DeleteBehavior.ClientSetNull)
                .HasConstraintName("FK_Lease_Contract_Application");
        });

        modelBuilder.Entity<LeaseOccupant>(entity =>
        {
            entity.HasKey(e => new { e.LeaseId, e.OccupantNo });
            entity.ToTable("Lease_Occupant", tb =>
            {
                tb.HasTrigger("TR_Lease_Occupant_Validate");
                tb.HasCheckConstraint("CK_Lease_Occupant_DOB", "([Date_Of_Birth] IS NULL OR [Date_Of_Birth]>='1900-01-01' AND [Date_Of_Birth]<=CONVERT([date],getdate()))");
                tb.HasCheckConstraint("CK_Lease_Occupant_No", "([Occupant_No]>(0))");
            });

            entity.Property(e => e.LeaseId)
                .HasColumnName("Lease_ID")
                .IsRequired();
            entity.Property(e => e.OccupantNo).HasColumnName("Occupant_No");
            entity.Property(e => e.DateOfBirth).HasColumnName("Date_Of_Birth");
            entity.Property(e => e.Fname)
                .HasMaxLength(50)
                .HasColumnName("FName");
            entity.Property(e => e.Lname)
                .HasMaxLength(50)
                .HasColumnName("LName");
            entity.Property(e => e.Relationship).HasMaxLength(50);

            entity.HasOne(d => d.Lease).WithMany(p => p.LeaseOccupants)
                .HasForeignKey(d => d.LeaseId)
                .OnDelete(DeleteBehavior.Cascade)
                .HasConstraintName("FK_Lease_Occupant_Lease");
        });

        modelBuilder.Entity<MaintenanceRequest>(entity =>
        {
            entity.HasKey(e => e.ReqId);
            entity.ToTable("Maintenance_Request", tb =>
            {
                tb.HasTrigger("TR_Maintenance_Request_Validate");
                tb.HasCheckConstraint("CK_Maintenance_Request_Costs", "(([Estimated_Cost] IS NULL OR [Estimated_Cost]>=(0)) AND ([Actual_Cost] IS NULL OR [Actual_Cost]>=(0)))");
                tb.HasCheckConstraint("CK_Maintenance_Request_DamagePair", "([Report_ID] IS NULL AND [Item_No] IS NULL OR [Report_ID] IS NOT NULL AND [Item_No] IS NOT NULL)");
                tb.HasCheckConstraint("CK_Maintenance_Request_ResolvedDate", "([Resolved_Date] IS NULL OR [Resolved_Date]>=[Request_Date])");
                tb.HasCheckConstraint("CK_Maintenance_Request_Status", "([Status]=N'Closed' OR [Status]=N'Resolved' OR [Status]=N'In Progress' OR [Status]=N'Open')");
            });

            entity.HasIndex(e => new { e.ReportId, e.ItemNo }, "UQ_Maintenance_Request_Damage")
                .IsUnique()
                .HasFilter("([Report_ID] IS NOT NULL AND [Item_No] IS NOT NULL)");

            entity.HasIndex(e => e.LeaseId, "IX_Maintenance_Request_Lease");

            entity.Property(e => e.ReqId).HasColumnName("Req_ID");
            entity.Property(e => e.ActualCost)
                .HasColumnType("decimal(12, 2)")
                .HasColumnName("Actual_Cost");
            entity.Property(e => e.Description).HasMaxLength(500);
            entity.Property(e => e.EstimatedCost)
                .HasColumnType("decimal(12, 2)")
                .HasColumnName("Estimated_Cost");
            entity.Property(e => e.ItemNo).HasColumnName("Item_No");
            entity.Property(e => e.LeaseId)
                .HasColumnName("Lease_ID")
                .IsRequired();
            entity.Property(e => e.ReportId).HasColumnName("Report_ID");
            entity.Property(e => e.RequestDate)
                .HasDefaultValueSql("(CONVERT([date],getdate()))")
                .HasColumnName("Request_Date");
            entity.Property(e => e.ResolutionMethod)
                .HasMaxLength(200)
                .HasColumnName("Resolution_Method");
            entity.Property(e => e.ResolvedDate).HasColumnName("Resolved_Date");
            entity.Property(e => e.Status)
                .HasMaxLength(30)
                .HasDefaultValue("Open");

            entity.HasOne(d => d.DamageRecord).WithOne(p => p.MaintenanceRequest)
                .HasForeignKey<MaintenanceRequest>(d => new { d.ReportId, d.ItemNo })
                .OnDelete(DeleteBehavior.ClientSetNull)
                .HasConstraintName("FK_Maintenance_Request_Damage");

            entity.HasOne(d => d.Lease).WithMany(p => p.MaintenanceRequests)
                .HasForeignKey(d => d.LeaseId)
                .IsRequired()
                .OnDelete(DeleteBehavior.ClientSetNull)
                .HasConstraintName("FK_Maintenance_Request_Lease");
        });

        modelBuilder.Entity<OrderItem>(entity =>
        {
            entity.HasKey(e => new { e.OrderId, e.PackageId });
            entity.ToTable("Order_Item", tb =>
            {
                tb.HasTrigger("TR_Order_Item_Validate");
                tb.HasCheckConstraint("CK_Order_Item_Price", "([Price]>=(0))");
                tb.HasCheckConstraint("CK_Order_Item_Quantity", "([Quantity]>(0))");
            });

            entity.Property(e => e.OrderId).HasColumnName("Order_ID");
            entity.Property(e => e.PackageId).HasColumnName("Package_ID");
            entity.Property(e => e.Price).HasColumnType("decimal(12, 2)");
            entity.Property(e => e.Quantity).HasDefaultValue(1);

            entity.HasOne(d => d.Order).WithMany(p => p.OrderItems)
                .HasForeignKey(d => d.OrderId)
                .OnDelete(DeleteBehavior.ClientSetNull)
                .HasConstraintName("FK_Order_Item_Order");

            entity.HasOne(d => d.Package).WithMany(p => p.OrderItems)
                .HasForeignKey(d => d.PackageId)
                .OnDelete(DeleteBehavior.ClientSetNull)
                .HasConstraintName("FK_Order_Item_Package");
        });

        modelBuilder.Entity<Penalty>(entity =>
        {
            entity.ToTable("Penalty", tb =>
            {
                tb.HasTrigger("TR_Penalty_Validate");
                tb.HasCheckConstraint("CK_Penalty_Amount_ByType", "([Type]=N'Ban' AND [Amount]=(0) OR ([Type]=N'Deduction' OR [Type]=N'Addition') AND [Amount]>(0))");
                tb.HasCheckConstraint("CK_Penalty_Invoice_TenantOnly", "([Invoice_ID] IS NULL OR [Tenant_ID] IS NOT NULL)");
                tb.HasCheckConstraint("CK_Penalty_Recipient_XOR", "([Tenant_ID] IS NOT NULL AND [Landlord_ID] IS NULL OR [Tenant_ID] IS NULL AND [Landlord_ID] IS NOT NULL)");
                tb.HasCheckConstraint("CK_Penalty_Type", "([Type]=N'Ban' OR [Type]=N'Addition' OR [Type]=N'Deduction')");
            });

            entity.HasIndex(e => e.InvoiceId, "IX_Penalty_Invoice")
                .HasFilter("([Invoice_ID] IS NOT NULL)");

            entity.HasIndex(e => e.TenantId, "IX_Penalty_Tenant")
                .HasFilter("([Tenant_ID] IS NOT NULL)");

            entity.HasIndex(e => e.LandlordId, "IX_Penalty_Landlord")
                .HasFilter("([Landlord_ID] IS NOT NULL)");

            entity.Property(e => e.PenaltyId).HasColumnName("Penalty_ID");
            entity.Property(e => e.Amount).HasColumnType("decimal(12, 2)");
            entity.Property(e => e.BanEndAt)
                .HasPrecision(0)
                .HasColumnName("Ban_End_At");
            entity.Property(e => e.BanStatus)
                .HasMaxLength(20)
                .HasColumnName("Ban_Status");
            entity.Property(e => e.ComplaintId).HasColumnName("Complaint_ID");
            entity.Property(e => e.InvoiceId).HasColumnName("Invoice_ID");
            entity.Property(e => e.IsPermanentBan)
                .HasDefaultValue(false)
                .HasColumnName("Is_Permanent_Ban");
            entity.Property(e => e.IssuedAt)
                .HasPrecision(0)
                .HasDefaultValueSql("(sysdatetime())")
                .HasColumnName("Issued_At");
            entity.Property(e => e.LandlordId).HasColumnName("Landlord_ID");
            entity.Property(e => e.Reason).HasMaxLength(300);
            entity.Property(e => e.Source)
                .HasComputedColumnSql("(CASE WHEN [Complaint_ID] IS NULL THEN N'Direct' ELSE N'Complaint' END)", stored: false)
                .HasColumnName("Source");
            entity.Property(e => e.TenantId).HasColumnName("Tenant_ID");
            entity.Property(e => e.Type).HasMaxLength(20);

            entity.HasOne(d => d.Complaint).WithMany(p => p.Penalties)
                .HasForeignKey(d => d.ComplaintId)
                .OnDelete(DeleteBehavior.ClientSetNull)
                .HasConstraintName("FK_Penalty_Complaint");

            entity.HasOne(d => d.Invoice).WithMany(p => p.Penalties)
                .HasForeignKey(d => d.InvoiceId)
                .OnDelete(DeleteBehavior.ClientSetNull)
                .HasConstraintName("FK_Penalty_Invoice");

            entity.HasOne(d => d.Landlord).WithMany(p => p.Penalties)
                .HasForeignKey(d => d.LandlordId)
                .OnDelete(DeleteBehavior.ClientSetNull)
                .HasConstraintName("FK_Penalty_Landlord");

            entity.HasOne(d => d.Tenant).WithMany(p => p.Penalties)
                .HasForeignKey(d => d.TenantId)
                .OnDelete(DeleteBehavior.ClientSetNull)
                .HasConstraintName("FK_Penalty_Tenant");
        });

        modelBuilder.Entity<PropertyReview>(entity =>
        {
            entity.HasKey(e => new { e.TenantId, e.PropertyId });
            entity.ToTable("Property_Review", tb =>
            {
                tb.HasCheckConstraint("CK_Property_Review_Rate", "([Rate]>=(1) AND [Rate]<=(5))");
            });

            entity.Property(e => e.TenantId).HasColumnName("Tenant_ID");
            entity.Property(e => e.PropertyId).HasColumnName("Property_ID");
            entity.Property(e => e.Comment).HasMaxLength(500);
            entity.Property(e => e.CreatedAt)
                .HasPrecision(0)
                .HasDefaultValueSql("(sysdatetime())")
                .HasColumnName("Created_At");

            entity.HasOne(d => d.Property).WithMany(p => p.PropertyReviews)
                .HasForeignKey(d => d.PropertyId)
                .OnDelete(DeleteBehavior.ClientSetNull)
                .HasConstraintName("FK_Property_Review_Property");

            entity.HasOne(d => d.Tenant).WithMany(p => p.PropertyReviews)
                .HasForeignKey(d => d.TenantId)
                .OnDelete(DeleteBehavior.ClientSetNull)
                .HasConstraintName("FK_Property_Review_Tenant");
        });

        modelBuilder.Entity<PropertyViewing>(entity =>
        {
            entity.HasKey(e => new { e.TenantId, e.PropertyId, e.ViewingDate });
            entity.ToTable("Property_Viewing", tb =>
            {
                tb.HasCheckConstraint("CK_Property_Viewing_Status", "([Status]=N'No-Show' OR [Status]=N'Cancelled' OR [Status]=N'Completed' OR [Status]=N'Scheduled')");
            });

            entity.Property(e => e.TenantId).HasColumnName("Tenant_ID");
            entity.Property(e => e.PropertyId).HasColumnName("Property_ID");
            entity.Property(e => e.ViewingDate).HasColumnName("Viewing_Date");
            entity.Property(e => e.FeedbackNotes)
                .HasMaxLength(500)
                .HasColumnName("Feedback_Notes");
            entity.Property(e => e.Status)
                .HasMaxLength(30)
                .HasDefaultValue("Scheduled");
            entity.Property(e => e.ViewingTime)
                .HasPrecision(0)
                .HasColumnName("Viewing_Time");

            entity.HasOne(d => d.Property).WithMany(p => p.PropertyViewings)
                .HasForeignKey(d => d.PropertyId)
                .OnDelete(DeleteBehavior.ClientSetNull)
                .HasConstraintName("FK_Property_Viewing_Property");

            entity.HasOne(d => d.Tenant).WithMany(p => p.PropertyViewings)
                .HasForeignKey(d => d.TenantId)
                .OnDelete(DeleteBehavior.ClientSetNull)
                .HasConstraintName("FK_Property_Viewing_Tenant");
        });

        modelBuilder.Entity<RentPayment>(entity =>
        {
            entity.HasKey(e => e.PaymentId);
            entity.ToTable("Rent_Payment", tb =>
            {
                tb.HasTrigger("TR_Rent_Payment_Validate");
                tb.HasCheckConstraint("CK_Rent_Payment_Amount", "([Amount_Paid]>(0))");
                tb.HasCheckConstraint("CK_Rent_Payment_Method", "([Method]=N'Digital Wallet' OR [Method]=N'Cash' OR [Method]=N'Debit Card' OR [Method]=N'Credit Card' OR [Method]=N'Bank Transfer')");
                tb.HasCheckConstraint("CK_Rent_Payment_Status", "([Status]=N'Refunded' OR [Status]=N'Failed' OR [Status]=N'Pending' OR [Status]=N'Completed')");
            });

            entity.HasIndex(e => e.TransactionRef, "UQ_Rent_Payment_TxRef")
                .IsUnique()
                .HasFilter("([Transaction_Ref] IS NOT NULL)");

            entity.Property(e => e.PaymentId).HasColumnName("Payment_ID");
            entity.Property(e => e.AmountPaid)
                .HasColumnType("decimal(12, 2)")
                .HasColumnName("Amount_Paid");
            entity.Property(e => e.InvoiceId).HasColumnName("Invoice_ID");
            entity.Property(e => e.Method).HasMaxLength(30);
            entity.Property(e => e.PaymentDate)
                .HasDefaultValueSql("(CONVERT([date],getdate()))")
                .HasColumnName("Payment_Date");
            entity.Property(e => e.Status)
                .HasMaxLength(30)
                .HasDefaultValue("Pending");
            entity.Property(e => e.TransactionRef)
                .HasMaxLength(60)
                .HasColumnName("Transaction_Ref");

            entity.HasOne(d => d.Invoice).WithMany(p => p.RentPayments)
                .HasForeignKey(d => d.InvoiceId)
                .OnDelete(DeleteBehavior.ClientSetNull)
                .HasConstraintName("FK_Rent_Payment_Invoice");
        });

        modelBuilder.Entity<RentalApplication>(entity =>
        {
            entity.HasKey(e => e.ApplicationId);
            entity.ToTable("Rental_Application", tb =>
            {
                tb.HasCheckConstraint("CK_Rental_Application_Dates", "([Move_In_Date] IS NULL OR [Move_In_Date]>=[Application_Date])");
                tb.HasCheckConstraint("CK_Rental_Application_Rent", "([Monthly_Rent] IS NULL OR [Monthly_Rent]>(0))");
                tb.HasCheckConstraint("CK_Rental_Application_Status", "([Status]=N'Withdrawn' OR [Status]=N'Rejected' OR [Status]=N'Approved' OR [Status]=N'Pending')");
            });

            entity.Property(e => e.ApplicationId).HasColumnName("Application_ID");
            entity.Property(e => e.ApplicationDate)
                .HasDefaultValueSql("(CONVERT([date],getdate()))")
                .HasColumnName("Application_Date");
            entity.Property(e => e.MonthlyRent)
                .HasColumnType("decimal(12, 2)")
                .HasColumnName("Monthly_Rent");
            entity.Property(e => e.MoveInDate).HasColumnName("Move_In_Date");
            entity.Property(e => e.Notes).HasMaxLength(500);
            entity.Property(e => e.PropertyId).HasColumnName("Property_ID");
            entity.Property(e => e.Status)
                .HasMaxLength(30)
                .HasDefaultValue("Pending");
            entity.Property(e => e.TenantId).HasColumnName("Tenant_ID");

            entity.HasOne(d => d.Property).WithMany(p => p.RentalApplications)
                .HasForeignKey(d => d.PropertyId)
                .OnDelete(DeleteBehavior.ClientSetNull)
                .HasConstraintName("FK_Rental_Application_Property");

            entity.HasOne(d => d.Tenant).WithMany(p => p.RentalApplications)
                .HasForeignKey(d => d.TenantId)
                .OnDelete(DeleteBehavior.ClientSetNull)
                .HasConstraintName("FK_Rental_Application_Tenant");
        });

        modelBuilder.Entity<RentalProperty>(entity =>
        {
            entity.HasKey(e => e.PropertyId);
            entity.ToTable("Rental_Property", tb =>
            {
                tb.HasCheckConstraint("CK_Rental_Property_Counts", "([Rooms_Count]>(0) AND [Bathrooms_Count]>(0) AND ([Max_Occupants] IS NULL OR [Max_Occupants]>(0)))");
                tb.HasCheckConstraint("CK_Rental_Property_Metrics", "([Size]>(0) AND [Price]>(0))");
                tb.HasCheckConstraint("CK_Rental_Property_Status", "([Status]=N'Inactive' OR [Status]=N'Under Maintenance' OR [Status]=N'Rented' OR [Status]=N'Available' OR [Status]=N'Pending Approval')");
            });

            entity.Property(e => e.PropertyId).HasColumnName("Property_ID");
            entity.Property(e => e.Address).HasMaxLength(255);
            entity.Property(e => e.AdminId).HasColumnName("Admin_ID");
            entity.Property(e => e.BathroomsCount).HasColumnName("Bathrooms_Count");
            entity.Property(e => e.Description).HasMaxLength(500);
            entity.Property(e => e.District).HasMaxLength(100);
            entity.Property(e => e.LandlordId).HasColumnName("Landlord_ID");
            entity.Property(e => e.MaxOccupants).HasColumnName("Max_Occupants");
            entity.Property(e => e.Price).HasColumnType("decimal(12, 2)");
            entity.Property(e => e.RoomsCount).HasColumnName("Rooms_Count");
            entity.Property(e => e.Size).HasColumnType("decimal(10, 2)");
            entity.Property(e => e.Status)
                .HasMaxLength(30)
                .HasDefaultValue("Pending Approval");

            entity.HasOne(d => d.Admin).WithMany(p => p.RentalProperties)
                .HasForeignKey(d => d.AdminId)
                .OnDelete(DeleteBehavior.ClientSetNull)
                .HasConstraintName("FK_Rental_Property_Admin");

            entity.HasOne(d => d.Landlord).WithMany(p => p.RentalProperties)
                .HasForeignKey(d => d.LandlordId)
                .OnDelete(DeleteBehavior.ClientSetNull)
                .HasConstraintName("FK_Rental_Property_Landlord");

            entity.HasMany(d => d.Amenities).WithMany(p => p.Properties)
                .UsingEntity<Dictionary<string, object>>(
                    "PropertyAmenity",
                    r => r.HasOne<Amenity>().WithMany()
                        .HasForeignKey("AmenityId")
                        .OnDelete(DeleteBehavior.ClientSetNull)
                        .HasConstraintName("FK_Property_Amenity_Amenity"),
                    l => l.HasOne<RentalProperty>().WithMany()
                        .HasForeignKey("PropertyId")
                        .OnDelete(DeleteBehavior.Cascade)
                        .HasConstraintName("FK_Property_Amenity_Property"),
                    j =>
                    {
                        j.HasKey("PropertyId", "AmenityId");
                        j.ToTable("Property_Amenity");
                        j.IndexerProperty<int>("PropertyId").HasColumnName("Property_ID");
                        j.IndexerProperty<int>("AmenityId").HasColumnName("Amenity_ID");
                    });
        });

        modelBuilder.Entity<ServiceOrder>(entity =>
        {
            entity.HasKey(e => e.OrderId);
            entity.ToTable("Service_Order", tb =>
            {
                tb.HasTrigger("TR_Service_Order_Validate");
                tb.HasCheckConstraint("CK_Service_Order_Status", "([Status]=N'Cancelled' OR [Status]=N'Completed' OR [Status]=N'In Progress' OR [Status]=N'Confirmed' OR [Status]=N'Pending')");
            });

            entity.HasIndex(e => e.MaintenanceReqId, "UQ_Service_Order_MaintReq")
                .IsUnique()
                .HasFilter("([Maintenance_Req_ID] IS NOT NULL)");

            entity.Property(e => e.OrderId).HasColumnName("Order_ID");
            entity.Property(e => e.LandlordId).HasColumnName("Landlord_ID");
            entity.Property(e => e.MaintenanceReqId).HasColumnName("Maintenance_Req_ID");
            entity.Property(e => e.OrderDate)
                .HasDefaultValueSql("(CONVERT([date],getdate()))")
                .HasColumnName("Order_Date");
            entity.Property(e => e.Status)
                .HasMaxLength(30)
                .HasDefaultValue("Pending");

            entity.HasOne(d => d.Landlord).WithMany(p => p.ServiceOrders)
                .HasForeignKey(d => d.LandlordId)
                .OnDelete(DeleteBehavior.ClientSetNull)
                .HasConstraintName("FK_Service_Order_Landlord");

            entity.HasOne(d => d.MaintenanceReq).WithOne(p => p.ServiceOrder)
                .HasForeignKey<ServiceOrder>(d => d.MaintenanceReqId)
                .OnDelete(DeleteBehavior.ClientSetNull)
                .HasConstraintName("FK_Service_Order_MaintReq");
        });

        modelBuilder.Entity<ServicePackage>(entity =>
        {
            entity.HasKey(e => e.PackageId);
            entity.ToTable("Service_Package", tb =>
            {
                tb.HasCheckConstraint("CK_Service_Package_Price", "([Price]>=(0))");
            });

            entity.Property(e => e.PackageId).HasColumnName("Package_ID");
            entity.Property(e => e.AddedDate)
                .HasDefaultValueSql("(CONVERT([date],getdate()))")
                .HasColumnName("Added_Date");
            entity.Property(e => e.AdminId).HasColumnName("Admin_ID");
            entity.Property(e => e.Description).HasMaxLength(500);
            entity.Property(e => e.EstimatedTime)
                .HasMaxLength(50)
                .HasColumnName("Estimated_Time");
            entity.Property(e => e.IsActive)
                .HasDefaultValue(true)
                .HasColumnName("Is_Active");
            entity.Property(e => e.Price).HasColumnType("decimal(12, 2)");
            entity.Property(e => e.ServiceCategory)
                .HasMaxLength(80)
                .HasColumnName("Service_Category");
            entity.Property(e => e.Title).HasMaxLength(120);

            entity.HasOne(d => d.Admin).WithMany(p => p.ServicePackages)
                .HasForeignKey(d => d.AdminId)
                .OnDelete(DeleteBehavior.ClientSetNull)
                .HasConstraintName("FK_Service_Package_Admin");
        });

        modelBuilder.Entity<Tenant>(entity =>
        {
            entity.HasKey(e => e.UserId);
            entity.ToTable("Tenant");

            entity.Property(e => e.UserId)
                .ValueGeneratedNever()
                .HasColumnName("User_ID");

            entity.HasOne(d => d.User).WithOne(p => p.Tenant)
                .HasForeignKey<Tenant>(d => d.UserId)
                .OnDelete(DeleteBehavior.ClientSetNull)
                .HasConstraintName("FK_Tenant_Users");
        });

        modelBuilder.Entity<TenantReview>(entity =>
        {
            entity.HasKey(e => new { e.LandlordId, e.TenantId });
            entity.ToTable("Tenant_Review", tb =>
            {
                tb.HasCheckConstraint("CK_Tenant_Review_Rate", "([Rate]>=(1) AND [Rate]<=(5))");
            });

            entity.Property(e => e.LandlordId).HasColumnName("Landlord_ID");
            entity.Property(e => e.TenantId).HasColumnName("Tenant_ID");
            entity.Property(e => e.Comment).HasMaxLength(500);
            entity.Property(e => e.CreatedAt)
                .HasPrecision(0)
                .HasDefaultValueSql("(sysdatetime())")
                .HasColumnName("Created_At");

            entity.HasOne(d => d.Landlord).WithMany(p => p.TenantReviews)
                .HasForeignKey(d => d.LandlordId)
                .OnDelete(DeleteBehavior.ClientSetNull)
                .HasConstraintName("FK_Tenant_Review_Landlord");

            entity.HasOne(d => d.Tenant).WithMany(p => p.TenantReviews)
                .HasForeignKey(d => d.TenantId)
                .OnDelete(DeleteBehavior.ClientSetNull)
                .HasConstraintName("FK_Tenant_Review_Tenant");
        });

        modelBuilder.Entity<User>(entity =>
        {
            entity.ToTable("Users", tb =>
            {
                tb.HasTrigger("TR_Users_Validate");
                tb.HasCheckConstraint("CK_Users_Ban_Consistency", "([Is_Banned]=(0) AND [Is_Permanent_Ban]=(0) AND [Ban_End_At] IS NULL OR [Is_Banned]=(1) AND ([Is_Permanent_Ban]=(1) AND [Ban_End_At] IS NULL OR [Is_Permanent_Ban]=(0) AND [Ban_End_At] IS NOT NULL))");
                tb.HasCheckConstraint("CK_Users_DOB", "([Date_Of_Birth] IS NULL OR [Date_Of_Birth]>='1900-01-01' AND [Date_Of_Birth]<=CONVERT([date],getdate()))");
            });

            entity.HasIndex(e => e.Email, "UQ_Users_Email").IsUnique();
            entity.HasIndex(e => e.UserName, "UQ_Users_UserName").IsUnique();
            entity.HasIndex(e => new { e.IsBanned, e.IsPermanentBan, e.BanEndAt }, "IX_Users_Banned")
                .HasFilter("([Is_Banned] = 1)");

            entity.Property(e => e.UserId).HasColumnName("User_ID");
            entity.Property(e => e.BanEndAt)
                .HasPrecision(0)
                .HasColumnName("Ban_End_At");
            entity.Property(e => e.DateOfBirth).HasColumnName("Date_Of_Birth");
            entity.Property(e => e.Email).HasMaxLength(100);
            entity.Property(e => e.Fname)
                .HasMaxLength(50)
                .HasColumnName("FName");
            entity.Property(e => e.IsBanned)
                .HasDefaultValue(false)
                .HasColumnName("Is_Banned");
            entity.Property(e => e.IsPermanentBan)
                .HasDefaultValue(false)
                .HasColumnName("Is_Permanent_Ban");
            entity.Property(e => e.Lname)
                .HasMaxLength(50)
                .HasColumnName("LName");
            entity.Property(e => e.Password).HasMaxLength(255);
            entity.Property(e => e.Phone).HasMaxLength(20);
            entity.Property(e => e.UserName).HasMaxLength(50);
        });

        modelBuilder.Entity<VwLandlordRating>(entity =>
        {
            entity.HasNoKey().ToView("vw_Landlord_Ratings");

            entity.Property(e => e.AvgRating)
                .HasColumnType("decimal(3, 2)")
                .HasColumnName("Avg_Rating");
            entity.Property(e => e.LandlordId).HasColumnName("Landlord_ID");
            entity.Property(e => e.LandlordName)
                .HasMaxLength(101)
                .HasColumnName("Landlord_Name");
            entity.Property(e => e.ReviewCount).HasColumnName("Review_Count");
        });

        modelBuilder.Entity<VwRentalPropertyRating>(entity =>
        {
            entity.HasNoKey().ToView("vw_Rental_Property_Ratings");

            entity.Property(e => e.Address).HasMaxLength(255);
            entity.Property(e => e.AvgRating)
                .HasColumnType("decimal(3, 2)")
                .HasColumnName("Avg_Rating");
            entity.Property(e => e.District).HasMaxLength(100);
            entity.Property(e => e.Price).HasColumnType("decimal(12, 2)");
            entity.Property(e => e.PropertyId).HasColumnName("Property_ID");
            entity.Property(e => e.ReviewCount).HasColumnName("Review_Count");
            entity.Property(e => e.Status).HasMaxLength(30);
        });

        modelBuilder.Entity<VwTenantRating>(entity =>
        {
            entity.HasNoKey().ToView("vw_Tenant_Ratings");

            entity.Property(e => e.AvgRating)
                .HasColumnType("decimal(3, 2)")
                .HasColumnName("Avg_Rating");
            entity.Property(e => e.ReviewCount).HasColumnName("Review_Count");
            entity.Property(e => e.TenantId).HasColumnName("Tenant_ID");
            entity.Property(e => e.TenantName)
                .HasMaxLength(101)
                .HasColumnName("Tenant_Name");
        });

        OnModelCreatingPartial(modelBuilder);
    }

    partial void OnModelCreatingPartial(ModelBuilder modelBuilder);
}

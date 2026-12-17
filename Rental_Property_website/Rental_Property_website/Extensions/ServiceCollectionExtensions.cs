using Rental_Property_website.Security;
using Rental_Property_website.Services;
using Rental_Property_website.Services.BackgroundJobs;
using Rental_Property_website.Services.Implementations;
using Rental_Property_website.Services.Interfaces;

namespace Rental_Property_website.Extensions;

public static class ServiceCollectionExtensions
{
    public static IServiceCollection AddApplicationServices(this IServiceCollection services)
    {
        // Security Singletons (JWT Revocation & Auth Cache)
        services.AddSingleton<ITokenRevocationStore, TokenRevocationStore>();
        services.AddSingleton<IUserAuthCache, UserAuthCache>();
        services.AddSingleton<IBackgroundNotificationQueue, BackgroundNotificationQueue>();

        // File Storage & Core Infrastructure
        services.AddScoped<IFileStorageService, LocalFileStorageService>();

        // Auth, Security & User Management
        services.AddScoped<ITokenService, TokenService>();
        services.AddScoped<IEmailService, EmailService>();
        services.AddScoped<IAuthService, AuthService>();
        services.AddScoped<IUserService, UserService>();

        // Properties, Amenities, Viewings & Three-Way Reviews
        services.AddScoped<IPropertyService, PropertyService>();
        services.AddScoped<IAmenityService, AmenityService>();
        services.AddScoped<IViewingService, ViewingService>();
        services.AddScoped<IReviewService, ReviewService>();

        // Rental Applications, Lease Contracts & Landlord Tenant Directory
        services.AddScoped<IApplicationService, ApplicationService>();
        services.AddScoped<ILeaseService, LeaseService>();
        services.AddScoped<ILandlordTenantDirectoryService, LandlordTenantDirectoryService>();

        // Tenant Billing, Rent Payments & Admin Invoice Adjustments
        services.AddScoped<ITenantInvoiceService, TenantInvoiceService>();
        services.AddScoped<IPaymentService, PaymentService>();
        services.AddScoped<IAdminInvoiceService, AdminInvoiceService>();

        // Governance: Complaints, Penalties & User Bans
        services.AddScoped<IComplaintService, ComplaintService>();
        services.AddScoped<IPenaltyService, PenaltyService>();
        services.AddScoped<IBanService, BanService>();

        // Module 7: Maintenance Requests, Move-Out Inspections & Deposit Settlements
        services.AddScoped<IMaintenanceService, MaintenanceService>();
        services.AddScoped<IInspectionService, InspectionService>();
        services.AddScoped<IDepositSettlementService, DepositSettlementService>();

        // Module 8: Service Catalog, Service Orders & Landlord Expenses
        services.AddScoped<IServiceCatalogService, ServiceCatalogService>();
        services.AddScoped<IServiceOrderService, ServiceOrderService>();
        services.AddScoped<ILandlordExpenseService, LandlordExpenseService>();

        // Module 9: GUI Analytics & Statistical Reports (M1-M10 & D1-D4)
        services.AddScoped<IManagerialReportService, ManagerialReportService>();
        services.AddScoped<IDetailedReportService, DetailedReportService>();

        // Background Lifecycle Jobs
        services.AddHostedService<ViewingLifecycleBackgroundService>();
        services.AddHostedService<BanExpiryBackgroundService>();
        services.AddHostedService<LeaseLifecycleBackgroundService>();
        services.AddHostedService<BackgroundNotificationWorker>();

        return services;
    }
}

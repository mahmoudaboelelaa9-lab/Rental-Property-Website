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

        // Auth, Security & User Management
        services.AddScoped<ITokenService, TokenService>();
        services.AddScoped<EmailService>();
        services.AddScoped<IAuthService, AuthService>();
        services.AddScoped<IUserService, UserService>();

        // Properties, Amenities & Viewings
        services.AddScoped<IPropertyService, PropertyService>();
        services.AddScoped<IAmenityService, AmenityService>();
        services.AddScoped<IViewingService, ViewingService>();

        // Rental Applications & Lease Contracts
        services.AddScoped<IApplicationService, ApplicationService>();
        services.AddScoped<ILeaseService, LeaseService>();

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

        // Background Lifecycle Jobs
        services.AddHostedService<ViewingLifecycleBackgroundService>();
        services.AddHostedService<BanExpiryBackgroundService>();

        return services;
    }
}

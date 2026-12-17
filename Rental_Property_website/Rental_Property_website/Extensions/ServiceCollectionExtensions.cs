using Rental_Property_website.Services;
using Rental_Property_website.Services.BackgroundJobs;
using Rental_Property_website.Services.Implementations;
using Rental_Property_website.Services.Interfaces;

namespace Rental_Property_website.Extensions;

public static class ServiceCollectionExtensions
{
    public static IServiceCollection AddApplicationServices(this IServiceCollection services)
    {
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

        // Background Lifecycle Jobs
        services.AddHostedService<ViewingLifecycleBackgroundService>();

        return services;
    }
}

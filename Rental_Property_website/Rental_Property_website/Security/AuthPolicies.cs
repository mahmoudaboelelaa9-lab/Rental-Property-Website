namespace Rental_Property_website.Security;

public static class AuthPolicies
{
    public const string AdminOnly = "AdminOnly";
    public const string LandlordOnly = "LandlordOnly";
    public const string TenantOnly = "TenantOnly";
    public const string LandlordOrAdmin = "LandlordOrAdmin";
    public const string TenantOrLandlord = "TenantOrLandlord";
    public const string AnyAuthenticated = "AnyAuthenticated";
}

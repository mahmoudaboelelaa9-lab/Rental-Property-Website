namespace Rental_Property_website.Options;

public sealed class JwtOptions
{
    public const string SectionName = "Jwt";

    public string Key { get; set; } = string.Empty;
    public string Issuer { get; set; } = "RentalPropertyAPI";
    public string Audience { get; set; } = "RentalPropertyClient";
    public int ExpireDays { get; set; } = 7;
}

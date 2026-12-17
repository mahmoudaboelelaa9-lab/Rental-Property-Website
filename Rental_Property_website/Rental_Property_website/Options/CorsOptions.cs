namespace Rental_Property_website.Options;

public sealed class CorsOptions
{
    public const string SectionName = "Cors";

    public string[] AllowedOrigins { get; set; } =
    [
        "http://localhost:5173",
        "https://localhost:5173",
        "http://localhost:3000",
        "http://localhost:4173"
    ];
}

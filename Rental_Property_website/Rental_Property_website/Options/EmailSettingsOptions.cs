namespace Rental_Property_website.Options;

public sealed class EmailSettingsOptions
{
    public const string SectionName = "EmailSettings";

    public string SmtpHost { get; set; } = "smtp.gmail.com";
    public int SmtpPort { get; set; } = 587;
    public string? SenderEmail { get; set; }
    public string SenderName { get; set; } = "Sakan";
    public string? AppPassword { get; set; }
}

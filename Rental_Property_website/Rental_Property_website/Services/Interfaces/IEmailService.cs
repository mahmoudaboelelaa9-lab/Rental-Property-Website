namespace Rental_Property_website.Services.Interfaces
{
    public interface IEmailService
    {
        Task SendOtpEmailAsync(string toEmail, string fullName, string otpCode, CancellationToken ct = default);

        Task SendNotificationEmailAsync(string toEmail, string subject, string htmlBody, CancellationToken ct = default);
    }
}

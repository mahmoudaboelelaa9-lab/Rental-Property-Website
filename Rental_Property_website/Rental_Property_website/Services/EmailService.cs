using System.Net;
using System.Net.Mail;
using Microsoft.Extensions.Options;
using Rental_Property_website.Exceptions;
using Rental_Property_website.Options;
using Rental_Property_website.Services.Interfaces;

namespace Rental_Property_website.Services
{
    public class EmailService : IEmailService
    {
        private readonly EmailSettingsOptions _emailOptions;
        private readonly ILogger<EmailService> _logger;

        public EmailService(IOptions<EmailSettingsOptions> emailOptions, ILogger<EmailService> logger)
        {
            _emailOptions = emailOptions.Value;
            _logger = logger;
        }

        private sealed class SmtpConfig
        {
            public string Host { get; init; } = string.Empty;
            public int Port { get; init; }
            public string? SenderEmail { get; init; }
            public string SenderName { get; init; } = string.Empty;
            public string? AppPassword { get; init; }
            public bool IsConfigured { get; init; }
        }

        public async Task SendOtpEmailAsync(string toEmail, string fullName, string otpCode, CancellationToken ct = default)
        {
            var smtp = ResolveSmtpConfig();

            if (!smtp.IsConfigured)
            {
                _logger.LogError("SMTP settings are not configured; cannot send OTP email to {Email}.", toEmail);
                throw new ServiceUnavailableException(
                    "Email verification service is not configured. Please configure EmailSettings in User Secrets or environment variables.",
                    "SMTP_NOT_CONFIGURED");
            }

            var htmlBody = $@"
                <div style='font-family: Arial, sans-serif; max-width: 520px; margin: 0 auto; padding: 24px; border: 1px solid #e2e8f0; border-radius: 12px;'>
                    <h2 style='color: #1e293b; margin-top: 0;'>Verify your Gmail address</h2>
                    <p style='color: #475569; font-size: 15px;'>Hi {WebUtility.HtmlEncode(fullName)},</p>
                    <p style='color: #475569; font-size: 15px;'>Use the 6-digit verification code below to finish creating your Sakan account:</p>
                    <div style='text-align: center; margin: 24px 0;'>
                        <span style='display: inline-block; font-size: 32px; font-weight: bold; letter-spacing: 8px; color: #2563eb; background: #eff6ff; padding: 14px 24px; border-radius: 10px; border: 1px solid #bfdbfe;'>
                            {WebUtility.HtmlEncode(otpCode)}
                        </span>
                    </div>
                    <p style='color: #64748b; font-size: 13px;'>This code expires in <strong>10 minutes</strong>. If you did not request this, you can safely ignore this email.</p>
                </div>";

            using var message = new MailMessage
            {
                From = new MailAddress(smtp.SenderEmail!, smtp.SenderName),
                Subject = $"{otpCode} is your Sakan verification code",
                Body = htmlBody,
                IsBodyHtml = true
            };
            message.To.Add(toEmail);

            using var client = CreateSmtpClient(smtp.Host, smtp.Port, smtp.SenderEmail!, smtp.AppPassword!);

            try
            {
                await client.SendMailAsync(message, ct);
                _logger.LogInformation("OTP email sent successfully to {Email}", toEmail);
            }
            catch (OperationCanceledException) when (ct.IsCancellationRequested)
            {
                throw;
            }
            catch (Exception ex)
            {
                _logger.LogError(ex, "Failed to send OTP email to {Email}", toEmail);
                throw new ServiceUnavailableException(
                    "Unable to send verification email at the moment. Please try again shortly.",
                    "SMTP_DELIVERY_FAILED");
            }
        }

        public async Task SendNotificationEmailAsync(string toEmail, string subject, string htmlBody, CancellationToken ct = default)
        {
            if (string.IsNullOrWhiteSpace(toEmail))
            {
                return;
            }

            var smtp = ResolveSmtpConfig();

            if (!smtp.IsConfigured)
            {
                _logger.LogDebug("Skipping background notification email to {Email}: SMTP is not configured.", toEmail);
                return;
            }

            using var message = new MailMessage
            {
                From = new MailAddress(smtp.SenderEmail!, smtp.SenderName),
                Subject = subject,
                Body = htmlBody,
                IsBodyHtml = true
            };
            message.To.Add(toEmail);

            using var client = CreateSmtpClient(smtp.Host, smtp.Port, smtp.SenderEmail!, smtp.AppPassword!);

            try
            {
                await client.SendMailAsync(message, ct);
                _logger.LogInformation("Background notification email sent to {Email} ({Subject})", toEmail, subject);
            }
            catch (OperationCanceledException) when (ct.IsCancellationRequested)
            {
                throw;
            }
            catch (Exception ex)
            {
                _logger.LogWarning(ex, "Background notification email delivery failed for {Email} ({Subject})", toEmail, subject);
            }
        }

        private SmtpConfig ResolveSmtpConfig()
        {
            var smtpHost = "smtp.gmail.com";
            if (!string.IsNullOrWhiteSpace(_emailOptions.SmtpHost))
            {
                smtpHost = _emailOptions.SmtpHost;
            }

            var smtpPort = 587;
            if (_emailOptions.SmtpPort > 0)
            {
                smtpPort = _emailOptions.SmtpPort;
            }

            var senderName = "Sakan";
            if (!string.IsNullOrWhiteSpace(_emailOptions.SenderName))
            {
                senderName = _emailOptions.SenderName;
            }

            var senderEmail = _emailOptions.SenderEmail;
            var appPassword = _emailOptions.AppPassword;

            var configured = !string.IsNullOrWhiteSpace(senderEmail)
                && !string.IsNullOrWhiteSpace(appPassword)
                && !appPassword.Contains("YOUR_GMAIL_APP_PASSWORD", StringComparison.OrdinalIgnoreCase);

            return new SmtpConfig
            {
                Host = smtpHost,
                Port = smtpPort,
                SenderEmail = senderEmail,
                SenderName = senderName,
                AppPassword = appPassword,
                IsConfigured = configured
            };
        }

        private static SmtpClient CreateSmtpClient(string host, int port, string senderEmail, string appPassword)
        {
            return new SmtpClient(host, port)
            {
                EnableSsl = true,
                UseDefaultCredentials = false,
                Credentials = new NetworkCredential(senderEmail, appPassword),
                DeliveryMethod = SmtpDeliveryMethod.Network,
                Timeout = 15000
            };
        }
    }
}

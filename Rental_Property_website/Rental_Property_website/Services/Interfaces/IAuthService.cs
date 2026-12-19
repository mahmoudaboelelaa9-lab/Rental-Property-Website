using Rental_Property_website.DTOs.Auth;

namespace Rental_Property_website.Services.Interfaces
{
    public interface IAuthService
    {
        Task<RegisterPendingResponseDto> RegisterAsync(RegisterDto dto, CancellationToken ct = default);
        Task<AuthResponseDto> VerifyOtpAsync(VerifyOtpDto dto, CancellationToken ct = default);
        Task<string> ResendOtpAsync(ResendOtpDto dto, CancellationToken ct = default);
        Task<AuthResponseDto> LoginAsync(LoginDto dto, CancellationToken ct = default);
        void Logout(string? jti, DateTimeOffset? expiresAtUtc);
    }
}

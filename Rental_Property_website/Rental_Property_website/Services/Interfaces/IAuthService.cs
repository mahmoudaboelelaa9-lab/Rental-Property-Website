using Rental_Property_website.DTOs.Auth;

namespace Rental_Property_website.Services.Interfaces;

public interface IAuthService
{
    Task<RegisterPendingResponseDto> RegisterAsync(RegisterDto dto);
    Task<AuthResponseDto> VerifyOtpAsync(VerifyOtpDto dto);
    Task<string> ResendOtpAsync(ResendOtpDto dto);
    Task<AuthResponseDto> LoginAsync(LoginDto dto);
    void Logout(string? jti, DateTimeOffset? expiresAtUtc);
}

using System.IdentityModel.Tokens.Jwt;
using System.Security.Claims;
using Microsoft.AspNetCore.Authorization;
using Microsoft.AspNetCore.Mvc;
using Microsoft.AspNetCore.RateLimiting;
using Rental_Property_website.DTOs.Auth;
using Rental_Property_website.Security;
using Rental_Property_website.Services.Interfaces;

namespace Rental_Property_website.Controllers;

[Route("api/auth")]
[ApiController]
[AllowAnonymous]
public class AuthController : ControllerBase
{
    private readonly IAuthService _authService;

    public AuthController(IAuthService authService)
    {
        _authService = authService;
    }

    [HttpPost("register")]
    [EnableRateLimiting(RateLimitPolicies.OtpEmail)]
    public async Task<ActionResult<RegisterPendingResponseDto>> Register([FromBody] RegisterDto dto)
        => Ok(await _authService.RegisterAsync(dto));

    [HttpPost("verify-otp")]
    [EnableRateLimiting(RateLimitPolicies.AuthStrict)]
    public async Task<ActionResult<AuthResponseDto>> VerifyOtp([FromBody] VerifyOtpDto dto)
        => Ok(await _authService.VerifyOtpAsync(dto));

    [HttpPost("resend-otp")]
    [EnableRateLimiting(RateLimitPolicies.OtpEmail)]
    public async Task<IActionResult> ResendOtp([FromBody] ResendOtpDto dto)
        => Ok(new { message = await _authService.ResendOtpAsync(dto) });

    [HttpPost("login")]
    [EnableRateLimiting(RateLimitPolicies.AuthStrict)]
    public async Task<ActionResult<AuthResponseDto>> Login([FromBody] LoginDto dto)
        => Ok(await _authService.LoginAsync(dto));

    [HttpPost("logout")]
    [Authorize]
    public IActionResult Logout()
    {
        var jti = User.FindFirstValue(JwtRegisteredClaimNames.Jti);
        var expRaw = User.FindFirstValue(JwtRegisteredClaimNames.Exp);
        DateTimeOffset? expiresAtUtc = long.TryParse(expRaw, out var expSeconds)
            ? DateTimeOffset.FromUnixTimeSeconds(expSeconds)
            : null;

        _authService.Logout(jti, expiresAtUtc);
        return Ok(new { message = "Logged out successfully." });
    }
}

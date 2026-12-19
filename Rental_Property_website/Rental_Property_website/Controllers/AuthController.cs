using System.IdentityModel.Tokens.Jwt;
using System.Security.Claims;
using Microsoft.AspNetCore.Authorization;
using Microsoft.AspNetCore.Mvc;
using Microsoft.AspNetCore.RateLimiting;
using Rental_Property_website.DTOs.Auth;
using Rental_Property_website.Security;
using Rental_Property_website.Services.Interfaces;

namespace Rental_Property_website.Controllers
{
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
        public async Task<ActionResult<RegisterPendingResponseDto>> Register(
            [FromBody] RegisterDto dto,
            CancellationToken ct)
        {
            var response = await _authService.RegisterAsync(dto, ct);

            return Ok(response);
        }

        [HttpPost("verify-otp")]
        [EnableRateLimiting(RateLimitPolicies.AuthStrict)]
        public async Task<ActionResult<AuthResponseDto>> VerifyOtp(
            [FromBody] VerifyOtpDto dto,
            CancellationToken ct)
        {
            var response = await _authService.VerifyOtpAsync(dto, ct);

            return Ok(response);
        }

        [HttpPost("resend-otp")]
        [EnableRateLimiting(RateLimitPolicies.OtpEmail)]
        public async Task<IActionResult> ResendOtp([FromBody] ResendOtpDto dto, CancellationToken ct)
        {
            var message = await _authService.ResendOtpAsync(dto, ct);

            return Ok(new { message });
        }

        [HttpPost("login")]
        [EnableRateLimiting(RateLimitPolicies.AuthStrict)]
        public async Task<ActionResult<AuthResponseDto>> Login([FromBody] LoginDto dto, CancellationToken ct)
        {
            var response = await _authService.LoginAsync(dto, ct);

            return Ok(response);
        }

        [HttpPost("logout")]
        [Authorize]
        public IActionResult Logout()
        {
            var jti = User.FindFirstValue(JwtRegisteredClaimNames.Jti);
            var expRaw = User.FindFirstValue(JwtRegisteredClaimNames.Exp);

            DateTimeOffset? expiresAtUtc = null;
            if (long.TryParse(expRaw, out var expSeconds))
            {
                expiresAtUtc = DateTimeOffset.FromUnixTimeSeconds(expSeconds);
            }

            _authService.Logout(jti, expiresAtUtc);

            return Ok(new { message = "Logged out successfully." });
        }
    }
}

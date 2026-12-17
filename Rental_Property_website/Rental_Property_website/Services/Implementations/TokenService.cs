using System.IdentityModel.Tokens.Jwt;
using System.Security.Claims;
using System.Text;
using Microsoft.AspNetCore.Identity;
using Microsoft.IdentityModel.Tokens;
using Rental_Property_website.Models;
using Rental_Property_website.Services.Interfaces;

namespace Rental_Property_website.Services.Implementations;

public class TokenService : ITokenService
{
    private readonly IConfiguration _config;
    private readonly PasswordHasher<User> _passwordHasher = new();

    public TokenService(IConfiguration config)
    {
        _config = config;
    }

    public string HashPassword(User user, string plainPassword)
    {
        return _passwordHasher.HashPassword(user, plainPassword);
    }

    public bool VerifyPassword(User user, string inputPassword)
    {
        if (string.IsNullOrEmpty(user.Password) || string.IsNullOrEmpty(inputPassword))
            return false;

        try
        {
            var result = _passwordHasher.VerifyHashedPassword(user, user.Password, inputPassword);
            return result == PasswordVerificationResult.Success ||
                   result == PasswordVerificationResult.SuccessRehashNeeded;
        }
        catch (FormatException)
        {
            return false;
        }
    }

    public string GenerateToken(User user, string role)
    {
        var jwtSection = _config.GetSection("Jwt");
        var key = jwtSection["Key"]
            ?? "PropertyRental_SuperSecret_DevKey_2026_ChangeInProd!";
        var issuer = jwtSection["Issuer"] ?? "RentalPropertyAPI";
        var audience = jwtSection["Audience"] ?? "RentalPropertyClient";
        var expireDays = int.TryParse(jwtSection["ExpireDays"], out var days) ? days : 7;

        var claims = new List<Claim>
        {
            new Claim(JwtRegisteredClaimNames.Jti, Guid.NewGuid().ToString("N")),
            new Claim(ClaimTypes.NameIdentifier, user.UserId.ToString()),
            new Claim(ClaimTypes.Name, user.UserName),
            new Claim(ClaimTypes.Email, user.Email),
            new Claim(ClaimTypes.Role, role),
            new Claim("fullName", $"{user.Fname} {user.Lname}")
        };

        var securityKey = new SymmetricSecurityKey(Encoding.UTF8.GetBytes(key));
        var credentials = new SigningCredentials(securityKey, SecurityAlgorithms.HmacSha256);

        var token = new JwtSecurityToken(
            issuer: issuer,
            audience: audience,
            claims: claims,
            expires: DateTime.UtcNow.AddDays(expireDays),
            signingCredentials: credentials
        );

        return new JwtSecurityTokenHandler().WriteToken(token);
    }
}

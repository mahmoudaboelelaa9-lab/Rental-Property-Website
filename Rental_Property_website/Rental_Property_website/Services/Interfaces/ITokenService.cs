using Rental_Property_website.Models;

namespace Rental_Property_website.Services.Interfaces
{
    public interface ITokenService
    {
        string HashPassword(User user, string plainPassword);
        bool VerifyPassword(User user, string inputPassword);
        string GenerateToken(User user, string role);
    }
}

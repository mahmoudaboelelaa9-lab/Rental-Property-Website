using Microsoft.AspNetCore.Authorization;
using Microsoft.AspNetCore.Mvc;
using Rental_Property_website.DTOs.Common;
using Rental_Property_website.DTOs.Governance;
using Rental_Property_website.Extensions;
using Rental_Property_website.Services.Interfaces;

namespace Rental_Property_website.Controllers;

[Route("api/admin/bans")]
[ApiController]
[Authorize(Roles = "Admin")]
public class BansController : ControllerBase
{
    private readonly IBanService _banService;

    public BansController(IBanService banService)
    {
        _banService = banService;
    }

    [HttpPost]
    public async Task<ActionResult<BanRecordDto>> IssueBan([FromBody] IssueBanDto dto, CancellationToken ct)
    {
        var created = await _banService.IssueBanAsync(User.GetRequiredUserId(), dto, ct);
        return Created($"/api/admin/bans/{created.PenaltyId}", created);
    }

    [HttpGet]
    public async Task<ActionResult<PagedResult<BanRecordDto>>> GetBans(
        [FromQuery] bool? activeOnly = null,
        [FromQuery] string? search = null,
        [FromQuery] int page = 1,
        [FromQuery] int pageSize = 20,
        CancellationToken ct = default)
        => Ok(await _banService.GetBansAsync(activeOnly, search, page, pageSize, ct));

    [HttpPatch("{userId:int}/lift")]
    public async Task<ActionResult<BanRecordDto>> LiftBan(int userId, CancellationToken ct)
        => Ok(await _banService.LiftBanAsync(userId, User.GetRequiredUserId(), ct));
}

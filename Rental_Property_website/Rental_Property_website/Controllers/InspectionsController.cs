using Microsoft.AspNetCore.Authorization;
using Microsoft.AspNetCore.Mvc;
using Microsoft.AspNetCore.Mvc.ModelBinding;
using Rental_Property_website.DTOs.Common;
using Rental_Property_website.DTOs.Inspections;
using Rental_Property_website.Extensions;
using Rental_Property_website.Services.Interfaces;

namespace Rental_Property_website.Controllers;

[ApiController]
public class InspectionsController : ControllerBase
{
    private readonly IInspectionService _inspectionService;
    private readonly IDepositSettlementService _settlementService;

    public InspectionsController(
        IInspectionService inspectionService,
        IDepositSettlementService settlementService)
    {
        _inspectionService = inspectionService;
        _settlementService = settlementService;
    }

    [HttpGet("api/landlord/inspections/eligible-leases")]
    [Authorize(Roles = "Landlord")]
    public async Task<ActionResult<List<EligibleInspectionLeaseDto>>> GetEligibleLeases(
        CancellationToken cancellationToken)
        => Ok(await _inspectionService.GetLandlordEligibleLeasesAsync(User.GetRequiredUserId(), cancellationToken));

    [HttpGet("api/landlord/inspections")]
    [Authorize(Roles = "Landlord")]
    public async Task<ActionResult<PagedResult<InspectionReportListItemDto>>> GetLandlordInspections(
        [FromQuery] bool? finalized,
        [FromQuery] string? search,
        [FromQuery] PaginationParams paging,
        CancellationToken cancellationToken)
        => Ok(await _inspectionService.GetLandlordInspectionsAsync(
            User.GetRequiredUserId(), finalized, search, paging, cancellationToken));

    [HttpPost("api/landlord/inspections")]
    [Authorize(Roles = "Landlord")]
    public async Task<ActionResult<InspectionReportDetailDto>> CreateReport(
        [FromBody] CreateInspectionReportDto dto,
        CancellationToken cancellationToken)
    {
        var created = await _inspectionService.CreateReportAsync(User.GetRequiredUserId(), dto, cancellationToken);
        return CreatedAtAction(nameof(GetByReportId), new { reportId = created.ReportId }, created);
    }

    [HttpGet("api/tenant/inspections")]
    [Authorize(Roles = "Tenant")]
    public async Task<ActionResult<PagedResult<InspectionReportListItemDto>>> GetTenantInspections(
        [FromQuery] PaginationParams paging,
        CancellationToken cancellationToken)
        => Ok(await _inspectionService.GetTenantInspectionsAsync(
            User.GetRequiredUserId(), paging, cancellationToken));

    [HttpGet("api/inspections/{reportId:int}")]
    [Authorize(Roles = "Tenant,Landlord,Admin")]
    public async Task<ActionResult<InspectionReportDetailDto>> GetByReportId(
        int reportId,
        CancellationToken cancellationToken)
        => Ok(await _inspectionService.GetByReportIdAsync(
            reportId, User.GetRequiredUserId(), User.GetRole(), cancellationToken));

    [HttpGet("api/inspections/lease/{leaseId:int}")]
    [Authorize(Roles = "Tenant,Landlord,Admin")]
    public async Task<ActionResult<InspectionReportDetailDto>> GetByLeaseId(
        int leaseId,
        CancellationToken cancellationToken)
        => Ok(await _inspectionService.GetByLeaseIdAsync(
            leaseId, User.GetRequiredUserId(), User.GetRole(), cancellationToken));

    [HttpPost("api/landlord/inspections/{reportId:int}/damages")]
    [Authorize(Roles = "Landlord")]
    public async Task<ActionResult<DamageRecordDto>> AddDamage(
        int reportId,
        [FromBody] DamageRecordInputDto dto,
        CancellationToken cancellationToken)
    {
        var created = await _inspectionService.AddDamageAsync(User.GetRequiredUserId(), reportId, dto, cancellationToken);
        return Created($"/api/inspections/{reportId}", created);
    }

    [HttpPut("api/landlord/inspections/{reportId:int}/damages/{itemNo:int}")]
    [Authorize(Roles = "Landlord")]
    public async Task<ActionResult<DamageRecordDto>> UpdateDamage(
        int reportId,
        int itemNo,
        [FromBody] DamageRecordInputDto dto,
        CancellationToken cancellationToken)
        => Ok(await _inspectionService.UpdateDamageAsync(
            User.GetRequiredUserId(), reportId, itemNo, dto, cancellationToken));

    [HttpDelete("api/landlord/inspections/{reportId:int}/damages/{itemNo:int}")]
    [Authorize(Roles = "Landlord")]
    public async Task<IActionResult> DeleteDamage(
        int reportId,
        int itemNo,
        CancellationToken cancellationToken)
    {
        await _inspectionService.DeleteDamageAsync(User.GetRequiredUserId(), reportId, itemNo, cancellationToken);
        return NoContent();
    }

    [HttpPost("api/landlord/inspections/{reportId:int}/damages/{itemNo:int}/to-maintenance")]
    [Authorize(Roles = "Landlord")]
    public async Task<ActionResult<DamageRecordDto>> ConvertDamageToMaintenance(
        int reportId,
        int itemNo,
        CancellationToken cancellationToken)
    {
        var updated = await _inspectionService.ConvertDamageToMaintenanceAsync(
            User.GetRequiredUserId(), reportId, itemNo, cancellationToken);
        return Created($"/api/maintenance/{updated.MaintenanceReqId}", updated);
    }

    [HttpPost("api/landlord/inspections/{reportId:int}/finalize")]
    [Authorize(Roles = "Landlord")]
    public async Task<ActionResult<DepositSettlementResultDto>> FinalizeDepositSettlement(
        int reportId,
        [FromBody(EmptyBodyBehavior = EmptyBodyBehavior.Allow)] FinalizeDepositSettlementDto? dto,
        CancellationToken cancellationToken)
        => Ok(await _settlementService.FinalizeDepositSettlementAsync(
            User.GetRequiredUserId(),
            reportId,
            dto ?? new FinalizeDepositSettlementDto(),
            cancellationToken));
}

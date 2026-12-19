using Microsoft.AspNetCore.Authorization;
using Microsoft.AspNetCore.Mvc;
using Microsoft.AspNetCore.Mvc.ModelBinding;
using Rental_Property_website.DTOs.Common;
using Rental_Property_website.DTOs.Inspections;
using Rental_Property_website.Extensions;
using Rental_Property_website.Services.Interfaces;

namespace Rental_Property_website.Controllers
{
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
        {
            var landlordId = User.GetRequiredUserId();
            var leases = await _inspectionService.GetLandlordEligibleLeasesAsync(landlordId, cancellationToken);

            return Ok(leases);
        }

        [HttpGet("api/landlord/inspections")]
        [Authorize(Roles = "Landlord")]
        public async Task<ActionResult<PagedResult<InspectionReportListItemDto>>> GetLandlordInspections(
            [FromQuery] bool? finalized,
            [FromQuery] string? search,
            [FromQuery] PaginationParams paging,
            CancellationToken cancellationToken)
        {
            var landlordId = User.GetRequiredUserId();
            var inspections = await _inspectionService.GetLandlordInspectionsAsync(
                landlordId,
                finalized,
                search,
                paging,
                cancellationToken);

            return Ok(inspections);
        }

        [HttpPost("api/landlord/inspections")]
        [Authorize(Roles = "Landlord")]
        public async Task<ActionResult<InspectionReportDetailDto>> CreateReport(
            [FromBody] CreateInspectionReportDto dto,
            CancellationToken cancellationToken)
        {
            var landlordId = User.GetRequiredUserId();
            var created = await _inspectionService.CreateReportAsync(landlordId, dto, cancellationToken);

            return CreatedAtAction(nameof(GetByReportId), new { reportId = created.ReportId }, created);
        }

        [HttpGet("api/tenant/inspections")]
        [Authorize(Roles = "Tenant")]
        public async Task<ActionResult<PagedResult<InspectionReportListItemDto>>> GetTenantInspections(
            [FromQuery] PaginationParams paging,
            CancellationToken cancellationToken)
        {
            var tenantId = User.GetRequiredUserId();
            var inspections = await _inspectionService.GetTenantInspectionsAsync(tenantId, paging, cancellationToken);

            return Ok(inspections);
        }

        [HttpGet("api/inspections/{reportId:int}")]
        [Authorize(Roles = "Tenant,Landlord,Admin")]
        public async Task<ActionResult<InspectionReportDetailDto>> GetByReportId(
            int reportId,
            CancellationToken cancellationToken)
        {
            var userId = User.GetRequiredUserId();
            var role = User.GetRole();
            var report = await _inspectionService.GetByReportIdAsync(reportId, userId, role, cancellationToken);

            return Ok(report);
        }

        [HttpGet("api/inspections/lease/{leaseId:int}")]
        [Authorize(Roles = "Tenant,Landlord,Admin")]
        public async Task<ActionResult<InspectionReportDetailDto>> GetByLeaseId(
            int leaseId,
            CancellationToken cancellationToken)
        {
            var userId = User.GetRequiredUserId();
            var role = User.GetRole();
            var report = await _inspectionService.GetByLeaseIdAsync(leaseId, userId, role, cancellationToken);

            return Ok(report);
        }

        [HttpPost("api/landlord/inspections/{reportId:int}/damages")]
        [Authorize(Roles = "Landlord")]
        public async Task<ActionResult<DamageRecordDto>> AddDamage(
            int reportId,
            [FromBody] DamageRecordInputDto dto,
            CancellationToken cancellationToken)
        {
            var landlordId = User.GetRequiredUserId();
            var created = await _inspectionService.AddDamageAsync(landlordId, reportId, dto, cancellationToken);

            return Created($"/api/inspections/{reportId}", created);
        }

        [HttpPut("api/landlord/inspections/{reportId:int}/damages/{itemNo:int}")]
        [Authorize(Roles = "Landlord")]
        public async Task<ActionResult<DamageRecordDto>> UpdateDamage(
            int reportId,
            int itemNo,
            [FromBody] DamageRecordInputDto dto,
            CancellationToken cancellationToken)
        {
            var landlordId = User.GetRequiredUserId();
            var updated = await _inspectionService.UpdateDamageAsync(
                landlordId,
                reportId,
                itemNo,
                dto,
                cancellationToken);

            return Ok(updated);
        }

        [HttpDelete("api/landlord/inspections/{reportId:int}/damages/{itemNo:int}")]
        [Authorize(Roles = "Landlord")]
        public async Task<IActionResult> DeleteDamage(
            int reportId,
            int itemNo,
            CancellationToken cancellationToken)
        {
            var landlordId = User.GetRequiredUserId();
            await _inspectionService.DeleteDamageAsync(landlordId, reportId, itemNo, cancellationToken);

            return NoContent();
        }

        [HttpPost("api/landlord/inspections/{reportId:int}/damages/{itemNo:int}/to-maintenance")]
        [Authorize(Roles = "Landlord")]
        public async Task<ActionResult<DamageRecordDto>> ConvertDamageToMaintenance(
            int reportId,
            int itemNo,
            CancellationToken cancellationToken)
        {
            var landlordId = User.GetRequiredUserId();
            var updated = await _inspectionService.ConvertDamageToMaintenanceAsync(
                landlordId,
                reportId,
                itemNo,
                cancellationToken);

            return Created($"/api/maintenance/{updated.MaintenanceReqId}", updated);
        }

        [HttpPost("api/landlord/inspections/{reportId:int}/finalize")]
        [Authorize(Roles = "Landlord")]
        public async Task<ActionResult<DepositSettlementResultDto>> FinalizeDepositSettlement(
            int reportId,
            [FromBody(EmptyBodyBehavior = EmptyBodyBehavior.Allow)] FinalizeDepositSettlementDto? dto,
            CancellationToken cancellationToken)
        {
            var landlordId = User.GetRequiredUserId();
            var request = dto ?? new FinalizeDepositSettlementDto();
            var settlement = await _settlementService.FinalizeDepositSettlementAsync(
                landlordId,
                reportId,
                request,
                cancellationToken);

            return Ok(settlement);
        }
    }
}

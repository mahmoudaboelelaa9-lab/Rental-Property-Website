using System.Data;
using Microsoft.Data.SqlClient;
using Microsoft.EntityFrameworkCore;
using Rental_Property_website.Data;
using Rental_Property_website.DTOs.Inspections;
using Rental_Property_website.Exceptions;
using Rental_Property_website.Services.Interfaces;

namespace Rental_Property_website.Services.Implementations
{
    public class DepositSettlementService : IDepositSettlementService
    {
        private readonly AppDbContext _context;
        private readonly ILogger<DepositSettlementService> _logger;

        public DepositSettlementService(AppDbContext context, ILogger<DepositSettlementService> logger)
        {
            _context = context;
            _logger = logger;
        }

        public async Task<DepositSettlementResultDto> FinalizeDepositSettlementAsync(
            int landlordId,
            int reportId,
            FinalizeDepositSettlementDto dto,
            CancellationToken ct = default)
        {
            await LeaseLifecycleHelper.SyncExpiredLeasesAsync(_context, ct);

            var reportMeta = await _context.InspectionReports
                .AsNoTracking()
                .Where(r => r.ReportId == reportId)
                .Select(r => new
                {
                    r.ReportId,
                    r.InvoiceId,
                    r.InspectionDate,
                    PropertyAddress = r.Lease.Application.Property.Address,
                    LeaseStatus = r.Lease.Status,
                    OwnerLandlordId = r.Lease.Application.Property.LandlordId
                })
                .FirstOrDefaultAsync(ct);

            if (reportMeta == null)
            {
                throw new NotFoundException("Inspection report not found.");
            }

            if (reportMeta.OwnerLandlordId != landlordId)
            {
                throw new ForbiddenException("Access denied. You can only finalize inspections for your own properties.");
            }

            if (reportMeta.InvoiceId.HasValue
                || await InspectionService.HasDepositRefundExpenseAsync(
                    _context,
                    reportMeta.OwnerLandlordId,
                    reportMeta.PropertyAddress,
                    reportMeta.InspectionDate,
                    ct))
            {
                throw new ConflictException("This inspection report has already been finalized and is locked.");
            }

            if (!string.Equals(reportMeta.LeaseStatus, "Expired", StringComparison.OrdinalIgnoreCase)
                && !string.Equals(reportMeta.LeaseStatus, "Terminated", StringComparison.OrdinalIgnoreCase))
            {
                throw new BadRequestException("Inspection can only be finalized after the lease has Expired or been Terminated.");
            }

            var rows = await _context.Database
                .SqlQueryRaw<DepositSettlementSpRowDto>(
                    "EXEC [dbo].[sp_Inspection_FinalizeDeposit] @Report_ID, @Landlord_ID, @Due_Days",
                    new object[]
                    {
                        new SqlParameter("@Report_ID", SqlDbType.Int) { Value = reportId },
                        new SqlParameter("@Landlord_ID", SqlDbType.Int) { Value = landlordId },
                        new SqlParameter("@Due_Days", SqlDbType.Int) { Value = dto.DueDays }
                    })
                .ToListAsync(ct);

            _context.ChangeTracker.Clear();

            var spRow = rows.FirstOrDefault();
            if (spRow == null)
            {
                throw new NotFoundException("Inspection report not found.");
            }

            var invoiceCreated = spRow.SettlementInvoiceId.HasValue && spRow.BalanceBilledToTenant > 0m;
            var refundExpenseCreated = spRow.RefundExpenseId.HasValue && spRow.DepositToReturnToTenant > 0m;

            _logger.LogInformation(
                "Landlord {LandlordId} finalized deposit settlement for inspection {ReportId}: Damages={TotalDamages}, Deposit={SecurityDeposit}, Billed={Billed}, Return={Refund}, InvoiceId={InvoiceId}, RefundExpenseId={RefundExpenseId}",
                landlordId,
                spRow.ReportId,
                spRow.TotalDamages,
                spRow.SecurityDeposit,
                spRow.BalanceBilledToTenant,
                spRow.DepositToReturnToTenant,
                spRow.SettlementInvoiceId,
                spRow.RefundExpenseId);

            string message;
            if (invoiceCreated)
            {
                message = $"Settlement finalized. An Inspection Settlement invoice for {spRow.BalanceBilledToTenant:N2} EGP has been billed to the tenant.";
            }
            else if (refundExpenseCreated)
            {
                message = $"Settlement finalized. The refundable deposit balance ({spRow.DepositToReturnToTenant:N2} EGP) has been recorded under Landlord Expenses (Other).";
            }
            else
            {
                message = "Settlement finalized. Damages match the security deposit with zero remaining balance.";
            }

            return new DepositSettlementResultDto
            {
                Message = message,
                ReportId = spRow.ReportId,
                LeaseId = spRow.LeaseId,
                SecurityDeposit = spRow.SecurityDeposit,
                TotalDamages = spRow.TotalDamages,
                DepositToReturnToTenant = spRow.DepositToReturnToTenant,
                BalanceBilledToTenant = spRow.BalanceBilledToTenant,
                SettlementInvoiceId = spRow.SettlementInvoiceId,
                InvoiceCreated = invoiceCreated,
                RefundExpenseId = spRow.RefundExpenseId,
                RefundExpenseCreated = refundExpenseCreated
            };
        }
    }
}

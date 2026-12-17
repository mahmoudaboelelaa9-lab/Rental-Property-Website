using System.Data;
using Microsoft.Data.SqlClient;
using Microsoft.EntityFrameworkCore;
using Rental_Property_website.Data;
using Rental_Property_website.DTOs.Inspections;
using Rental_Property_website.Exceptions;
using Rental_Property_website.Services.Interfaces;

namespace Rental_Property_website.Services.Implementations;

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
        var reportMeta = await _context.InspectionReports
            .AsNoTracking()
            .Where(r => r.ReportId == reportId)
            .Select(r => new
            {
                r.ReportId,
                r.InvoiceId,
                OwnerLandlordId = r.Lease.Application.Property.LandlordId
            })
            .FirstOrDefaultAsync(ct);

        if (reportMeta == null)
            throw new NotFoundException("Inspection report not found.");

        if (reportMeta.OwnerLandlordId != landlordId)
            throw new ForbiddenException("Access denied. You can only finalize inspections for your own properties.");

        if (reportMeta.InvoiceId.HasValue)
            throw new ConflictException("This inspection deposit settlement has already been finalized with a settlement invoice.");

        var rows = await _context.Database
            .SqlQueryRaw<DepositSettlementSpRowDto>(
                "EXEC [dbo].[sp_Inspection_FinalizeDeposit] @Report_ID, @Landlord_ID, @Due_Days",
                new[]
                {
                    new SqlParameter("@Report_ID", SqlDbType.Int) { Value = reportId },
                    new SqlParameter("@Landlord_ID", SqlDbType.Int) { Value = landlordId },
                    new SqlParameter("@Due_Days", SqlDbType.Int) { Value = dto.DueDays }
                })
            .ToListAsync(ct);

        _context.ChangeTracker.Clear();

        var spRow = rows.FirstOrDefault()
            ?? throw new NotFoundException("Inspection report not found.");

        var invoiceCreated = spRow.SettlementInvoiceId.HasValue && spRow.BalanceBilledToTenant > 0m;

        _logger.LogInformation(
            "Landlord {LandlordId} finalized deposit settlement for inspection {ReportId}: Damages={TotalDamages}, Deposit={SecurityDeposit}, Billed={Billed}, Return={Refund}, InvoiceId={InvoiceId}",
            landlordId,
            spRow.ReportId,
            spRow.TotalDamages,
            spRow.SecurityDeposit,
            spRow.BalanceBilledToTenant,
            spRow.DepositToReturnToTenant,
            spRow.SettlementInvoiceId);

        return new DepositSettlementResultDto
        {
            Message = invoiceCreated
                ? $"Settlement finalized. Inspection Settlement invoice generated for {spRow.BalanceBilledToTenant:N2} EGP."
                : spRow.DepositToReturnToTenant > 0m
                    ? $"Settlement finalized. Security deposit covers all damages; {spRow.DepositToReturnToTenant:N2} EGP is due back to the tenant."
                    : "Settlement finalized. Damages match the security deposit with zero remaining balance.",
            ReportId = spRow.ReportId,
            LeaseId = spRow.LeaseId,
            SecurityDeposit = spRow.SecurityDeposit,
            TotalDamages = spRow.TotalDamages,
            DepositToReturnToTenant = spRow.DepositToReturnToTenant,
            BalanceBilledToTenant = spRow.BalanceBilledToTenant,
            SettlementInvoiceId = spRow.SettlementInvoiceId,
            InvoiceCreated = invoiceCreated
        };
    }
}

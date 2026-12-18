using System.Data;
using Microsoft.Data.SqlClient;
using Microsoft.EntityFrameworkCore;
using Rental_Property_website.Data;
using Rental_Property_website.DTOs.Billing;
using Rental_Property_website.DTOs.Common;
using Rental_Property_website.Exceptions;
using Rental_Property_website.Models;
using Rental_Property_website.Services.Interfaces;

namespace Rental_Property_website.Services.Implementations;

public class AdminInvoiceService : IAdminInvoiceService
{
    private readonly AppDbContext _context;
    private readonly ILogger<AdminInvoiceService> _logger;

    public AdminInvoiceService(AppDbContext context, ILogger<AdminInvoiceService> logger)
    {
        _context = context;
        _logger = logger;
    }

    public async Task<PagedResult<AdminInvoiceItemDto>> GetAllInvoicesAsync(
        string? status = null,
        string? type = null,
        string? district = null,
        int? tenantId = null,
        int? leaseId = null,
        string? search = null,
        int page = 1,
        int pageSize = 20,
        CancellationToken ct = default)
    {
        var normalizedStatus = TenantInvoiceService.NormalizeStatus(status);
        var normalizedType = TenantInvoiceService.NormalizeType(type);

        var safePage = Math.Max(1, page);
        var safePageSize = Math.Clamp(pageSize, 1, PaginationParams.MaxPageSize);

        var query = _context.Invoices.AsNoTracking().AsQueryable();

        if (normalizedStatus != null)
            query = query.Where(i => i.Status == normalizedStatus);

        if (normalizedType != null)
            query = query.Where(i => i.Type == normalizedType);

        if (!string.IsNullOrWhiteSpace(district))
        {
            var d = district.Trim().ToLower();
            query = query.Where(i => i.Lease.Application.Property.District.ToLower().Contains(d));
        }

        if (tenantId.HasValue)
            query = query.Where(i => i.Lease.Application.TenantId == tenantId.Value);

        if (leaseId.HasValue)
            query = query.Where(i => i.LeaseId == leaseId.Value);

        var tokens = SearchQueryHelper.Tokenize(search);
        foreach (var rawToken in tokens)
        {
            var token = rawToken;
            query = query.Where(i =>
                (i.Lease.Application.Tenant.User.Fname + " " + i.Lease.Application.Tenant.User.Lname).ToLower().Contains(token) ||
                i.Lease.Application.Tenant.User.Fname.ToLower().Contains(token) ||
                i.Lease.Application.Tenant.User.Lname.ToLower().Contains(token) ||
                i.Lease.Application.Tenant.User.UserName.ToLower().Contains(token) ||
                i.Lease.Application.Tenant.User.Email.ToLower().Contains(token) ||
                (i.Lease.Application.Property.Landlord.User.Fname + " " + i.Lease.Application.Property.Landlord.User.Lname).ToLower().Contains(token) ||
                i.Lease.Application.Property.Landlord.User.Fname.ToLower().Contains(token) ||
                i.Lease.Application.Property.Landlord.User.Lname.ToLower().Contains(token) ||
                i.Lease.Application.Property.Landlord.User.UserName.ToLower().Contains(token) ||
                i.Lease.Application.Property.Landlord.User.Email.ToLower().Contains(token) ||
                i.Lease.Application.Property.Address.ToLower().Contains(token) ||
                i.Lease.Application.Property.District.ToLower().Contains(token) ||
                i.RentPayments.Any(p => p.TransactionRef != null && p.TransactionRef.ToLower().Contains(token)));
        }

        var totalCount = await query.CountAsync(ct);

        var items = await query
            .OrderByDescending(i => i.DueDate)
            .ThenByDescending(i => i.InvoiceId)
            .Skip((safePage - 1) * safePageSize)
            .Take(safePageSize)
            .Select(i => new AdminInvoiceItemDto
            {
                InvoiceId = i.InvoiceId,
                LeaseId = i.LeaseId,
                PropertyId = i.Lease.Application.PropertyId,
                PropertyAddress = i.Lease.Application.Property.Address,
                District = i.Lease.Application.Property.District,
                TenantId = i.Lease.Application.TenantId,
                TenantName = i.Lease.Application.Tenant.User.Fname + " " + i.Lease.Application.Tenant.User.Lname,
                TenantUserName = i.Lease.Application.Tenant.User.UserName,
                LandlordName = i.Lease.Application.Property.Landlord.User.Fname + " " + i.Lease.Application.Property.Landlord.User.Lname,
                LandlordUserName = i.Lease.Application.Property.Landlord.User.UserName,
                IssueDate = i.IssueDate,
                DueDate = i.DueDate,
                Type = i.Type,
                Status = i.Status,
                OriginalAmount = i.OriginalAmount ?? i.AmountToPay,
                AdjustmentTotal = i.AdjustmentTotal,
                AmountToPay = i.AmountToPay,
                PaidAmount = i.RentPayments
                    .Where(p => p.Status == "Completed")
                    .Sum(p => (decimal?)p.AmountPaid) ?? 0m,
                BalanceDue = i.AmountToPay - (i.RentPayments
                    .Where(p => p.Status == "Completed")
                    .Sum(p => (decimal?)p.AmountPaid) ?? 0m),
                AdjustmentNotes = i.AdjustmentNotes,
                LastAdjustedAt = i.LastAdjustedAt,
                LastAdjustedByName = i.LastAdjustedByNavigation != null
                    ? i.LastAdjustedByNavigation.User.Fname + " " + i.LastAdjustedByNavigation.User.Lname
                    : null
            })
            .ToListAsync(ct);

        return PagedResult<AdminInvoiceItemDto>.Create(items, totalCount, safePage, safePageSize);
    }

    public Task<InvoiceDetailDto> AdjustInvoiceAsync(
        int invoiceId,
        int adminId,
        AdjustInvoiceDto dto,
        CancellationToken ct = default)
        => AdjustInvoiceInternalAsync(
            invoiceId,
            adminId,
            dto.AdjustmentAmount,
            dto.Reason,
            dto.ComplaintId,
            recordPenalty: true,
            ct);

    public async Task<InvoiceDetailDto> AdjustInvoiceInternalAsync(
        int invoiceId,
        int adminId,
        decimal adjustmentAmount,
        string reason,
        int? complaintId,
        bool recordPenalty = true,
        CancellationToken ct = default)
    {
        if (!await _context.Admins.AsNoTracking().AnyAsync(a => a.UserId == adminId, ct))
            throw new ForbiddenException("Access denied. Only admins can adjust tenant invoices.");

        if (adjustmentAmount == 0m)
            throw new BadRequestException("Adjustment amount cannot be zero.");

        if (Math.Abs(adjustmentAmount) > 1000000m)
            throw new BadRequestException("Adjustment magnitude cannot exceed 1,000,000 EGP.");

        var cleanedReason = reason?.Trim() ?? string.Empty;
        if (string.IsNullOrWhiteSpace(cleanedReason))
            throw new BadRequestException("A reason is required for every invoice adjustment.");

        if (cleanedReason.Length > 300)
            throw new BadRequestException("Adjustment reason cannot exceed 300 characters.");

        if (complaintId.HasValue && !await _context.Complaints.AsNoTracking().AnyAsync(c => c.ComplaintId == complaintId.Value, ct))
            throw new NotFoundException("Referenced complaint was not found.");

        var ownsTransaction = _context.Database.CurrentTransaction == null;
        await using var tx = ownsTransaction ? await _context.Database.BeginTransactionAsync(ct) : null;

        await _context.Database.ExecuteSqlRawAsync(
            "SELECT [Invoice_ID] FROM [dbo].[Invoices] WITH (UPDLOCK, HOLDLOCK) WHERE [Invoice_ID] = @InvoiceId",
            [new SqlParameter("@InvoiceId", SqlDbType.Int) { Value = invoiceId }],
            ct);

        var invoice = await _context.Invoices
            .Include(i => i.Lease)
                .ThenInclude(l => l.Application)
            .Include(i => i.RentPayments)
            .FirstOrDefaultAsync(i => i.InvoiceId == invoiceId, ct);

        if (invoice == null)
            throw new NotFoundException("Invoice not found.");

        if (invoice.Status == "Cancelled")
            throw new BadRequestException("Cannot adjust a cancelled invoice.");

        var completedPaid = invoice.RentPayments
            .Where(p => p.Status == "Completed")
            .Sum(p => p.AmountPaid);

        if (invoice.Status == "Paid" || completedPaid >= invoice.AmountToPay)
            throw new BadRequestException(
                "Cannot adjust a fully paid invoice. Apply discounts to an upcoming unpaid invoice or issue a separate Penalty Adjustment invoice instead.");

        var newAmountToPay = invoice.AmountToPay + adjustmentAmount;
        if (newAmountToPay < 0m)
            throw new BadRequestException($"Adjustment would make the invoice amount negative (Current: {invoice.AmountToPay:N2} EGP, Adjustment: {adjustmentAmount:N2} EGP).");

        if (adjustmentAmount < 0m && newAmountToPay < completedPaid)
        {
            var remainingBalance = invoice.AmountToPay - completedPaid;
            throw new BadRequestException(
                $"Cannot deduct more than the remaining unpaid balance ({remainingBalance:N2} EGP). Apply any extra discount to an upcoming unpaid invoice instead.");
        }

        var now = AppClock.LocalNow;
        var today = AppClock.LocalToday;

        invoice.OriginalAmount ??= invoice.AmountToPay;
        invoice.AdjustmentTotal += adjustmentAmount;
        invoice.AmountToPay = newAmountToPay;
        invoice.LastAdjustedBy = adminId;
        invoice.LastAdjustedAt = now;
        invoice.AdjustmentNotes = cleanedReason;

        invoice.Status = ComputeInvoiceStatus(invoice.AmountToPay, completedPaid, invoice.DueDate, today);

        if (recordPenalty)
        {
            var tenantId = invoice.Lease.Application.TenantId;
            _context.Penalties.Add(new Penalty
            {
                TenantId = tenantId,
                LandlordId = null,
                InvoiceId = invoice.InvoiceId,
                ComplaintId = complaintId,
                AdminId = adminId,
                Type = adjustmentAmount > 0m ? "Addition" : "Deduction",
                Amount = Math.Abs(adjustmentAmount),
                Reason = cleanedReason,
                IssuedAt = now,
                IsPermanentBan = false,
                BanStartAt = null,
                BanEndAt = null,
                BanStatus = null,
                BanLiftedAt = null,
                BanLiftedBy = null
            });
        }

        await _context.SaveChangesAsync(ct);

        if (tx != null)
            await tx.CommitAsync(ct);

        _logger.LogInformation(
            "Admin {AdminId} adjusted Invoice {InvoiceId} by {Adjustment} EGP (NewAmount: {NewAmount}, NewStatus: {Status}).",
            adminId,
            invoiceId,
            adjustmentAmount,
            invoice.AmountToPay,
            invoice.Status);

        return await TenantInvoiceService.LoadInvoiceDetailOrThrowAsync(_context, invoice.InvoiceId, ct);
    }

    public async Task<InvoiceDetailDto> UpdateInvoiceStatusAsync(
        int invoiceId,
        int adminId,
        UpdateInvoiceStatusDto dto,
        CancellationToken ct = default)
    {
        if (!await _context.Admins.AsNoTracking().AnyAsync(a => a.UserId == adminId, ct))
            throw new ForbiddenException("Access denied. Only admins can update invoice status.");

        var normalizedStatus = TenantInvoiceService.NormalizeStatus(dto.Status)
            ?? throw new BadRequestException("Invoice status is required.");

        await using var tx = await _context.Database.BeginTransactionAsync(ct);

        await _context.Database.ExecuteSqlRawAsync(
            "SELECT [Invoice_ID] FROM [dbo].[Invoices] WITH (UPDLOCK, HOLDLOCK) WHERE [Invoice_ID] = @InvoiceId",
            [new SqlParameter("@InvoiceId", SqlDbType.Int) { Value = invoiceId }],
            ct);

        var invoice = await _context.Invoices
            .Include(i => i.RentPayments)
            .FirstOrDefaultAsync(i => i.InvoiceId == invoiceId, ct);

        if (invoice == null)
            throw new NotFoundException("Invoice not found.");

        var completedPaid = invoice.RentPayments
            .Where(p => p.Status == "Completed")
            .Sum(p => p.AmountPaid);

        if (normalizedStatus == "Cancelled" && completedPaid > 0m)
            throw new BadRequestException("Cannot cancel an invoice that has completed payments. Refund the completed payment(s) first.");

        if (normalizedStatus == "Paid" && completedPaid < invoice.AmountToPay)
            throw new BadRequestException($"Cannot mark invoice as Paid while balance due ({invoice.AmountToPay - completedPaid:N2} EGP) remains unpaid.");

        if (normalizedStatus == "Partially Paid" && (completedPaid <= 0m || completedPaid >= invoice.AmountToPay))
            throw new BadRequestException("Invoice can only be set to Partially Paid when completed payments cover part of the amount due.");

        invoice.Status = normalizedStatus;
        await _context.SaveChangesAsync(ct);
        await tx.CommitAsync(ct);

        _logger.LogInformation("Admin {AdminId} updated Invoice {InvoiceId} status to {Status}.", adminId, invoiceId, normalizedStatus);

        return await TenantInvoiceService.LoadInvoiceDetailOrThrowAsync(_context, invoice.InvoiceId, ct);
    }

    public async Task<InvoiceDetailDto> MarkPaymentRefundedAsync(
        int paymentId,
        int adminId,
        CancellationToken ct = default)
    {
        if (!await _context.Admins.AsNoTracking().AnyAsync(a => a.UserId == adminId, ct))
            throw new ForbiddenException("Access denied. Only admins can mark payments as refunded.");

        var targetInvoiceId = await _context.RentPayments
            .AsNoTracking()
            .Where(p => p.PaymentId == paymentId)
            .Select(p => (int?)p.InvoiceId)
            .FirstOrDefaultAsync(ct);

        if (!targetInvoiceId.HasValue)
            throw new NotFoundException("Payment record not found.");

        await using var tx = await _context.Database.BeginTransactionAsync(ct);

        await _context.Database.ExecuteSqlRawAsync(
            "SELECT [Invoice_ID] FROM [dbo].[Invoices] WITH (UPDLOCK, HOLDLOCK) WHERE [Invoice_ID] = @InvoiceId",
            [new SqlParameter("@InvoiceId", SqlDbType.Int) { Value = targetInvoiceId.Value }],
            ct);

        var payment = await _context.RentPayments
            .Include(p => p.Invoice)
                .ThenInclude(i => i.RentPayments)
            .FirstOrDefaultAsync(p => p.PaymentId == paymentId, ct);

        if (payment == null)
            throw new NotFoundException("Payment record not found.");

        if (payment.Status != "Completed")
            throw new BadRequestException($"Only completed payments can be marked as Refunded (Current status: {payment.Status}).");

        payment.Status = "Refunded";

        var invoice = payment.Invoice;
        var remainingCompletedPaid = invoice.RentPayments
            .Where(p => p.PaymentId != paymentId && p.Status == "Completed")
            .Sum(p => p.AmountPaid);

        if (invoice.Status != "Cancelled")
        {
            invoice.Status = ComputeInvoiceStatus(
                invoice.AmountToPay,
                remainingCompletedPaid,
                invoice.DueDate,
                AppClock.LocalToday);
        }

        await _context.SaveChangesAsync(ct);
        await tx.CommitAsync(ct);

        _logger.LogInformation(
            "Admin {AdminId} marked Payment {PaymentId} on Invoice {InvoiceId} as Refunded (NewInvoiceStatus: {Status}).",
            adminId,
            paymentId,
            invoice.InvoiceId,
            invoice.Status);

        return await TenantInvoiceService.LoadInvoiceDetailOrThrowAsync(_context, invoice.InvoiceId, ct);
    }

    private static string ComputeInvoiceStatus(
        decimal amountToPay,
        decimal completedPaid,
        DateOnly dueDate,
        DateOnly today)
    {
        if (amountToPay == 0m && completedPaid == 0m)
            return "Cancelled";
        if (completedPaid >= amountToPay)
            return "Paid";
        if (completedPaid > 0m)
            return "Partially Paid";
        if (dueDate < today)
            return "Overdue";
        return "Unpaid";
    }
}

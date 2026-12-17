using System.Security.Cryptography;
using Microsoft.EntityFrameworkCore;
using Rental_Property_website.Data;
using Rental_Property_website.DTOs.Billing;
using Rental_Property_website.Exceptions;
using Rental_Property_website.Models;
using Rental_Property_website.Services.Interfaces;

namespace Rental_Property_website.Services.Implementations;

public class PaymentService : IPaymentService
{
    private readonly AppDbContext _context;

    private static readonly HashSet<string> ValidPaymentMethods = new(StringComparer.OrdinalIgnoreCase)
    {
        "Bank Transfer", "Credit Card", "Debit Card", "Cash", "Digital Wallet"
    };

    private static readonly HashSet<string> PayableInvoiceStatuses = new(StringComparer.OrdinalIgnoreCase)
    {
        "Unpaid", "Partially Paid", "Overdue"
    };

    public PaymentService(AppDbContext context)
    {
        _context = context;
    }

    public async Task<PayInvoiceResponseDto> PayInvoiceAsync(int invoiceId, int tenantId, PayInvoiceDto dto)
    {
        if (!await _context.Tenants.AnyAsync(t => t.UserId == tenantId))
            throw new ForbiddenException("Access denied. Only tenants can pay rental invoices.");

        var normalizedMethod = ValidPaymentMethods
            .FirstOrDefault(m => m.Equals(dto.Method.Trim(), StringComparison.OrdinalIgnoreCase));

        if (normalizedMethod == null)
            throw new BadRequestException("Invalid payment method. Allowed: Bank Transfer, Credit Card, Debit Card, Cash, Digital Wallet.");

        if (dto.AmountPaid <= 0m || dto.AmountPaid > 1000000m)
            throw new BadRequestException("Payment amount must be between 0.01 and 1,000,000 EGP.");

        await using var tx = await _context.Database.BeginTransactionAsync();

        var invoice = await _context.Invoices
            .Include(i => i.Lease)
                .ThenInclude(l => l.Application)
            .Include(i => i.RentPayments)
            .FirstOrDefaultAsync(i => i.InvoiceId == invoiceId);

        if (invoice == null)
            throw new NotFoundException("Invoice not found.");

        if (invoice.Lease.Application.TenantId != tenantId)
            throw new ForbiddenException("Access denied. You can only pay your own invoices.");

        if (!PayableInvoiceStatuses.Contains(invoice.Status))
            throw new BadRequestException($"This invoice cannot be paid (Current status: {invoice.Status}).");

        var completedPaid = invoice.RentPayments
            .Where(p => p.Status == "Completed")
            .Sum(p => p.AmountPaid);

        var balanceDue = invoice.AmountToPay - completedPaid;
        if (balanceDue <= 0m)
            throw new BadRequestException("This invoice has no remaining balance due.");

        if (dto.AmountPaid > balanceDue)
            throw new BadRequestException($"Payment amount ({dto.AmountPaid:N2} EGP) exceeds the remaining balance due ({balanceDue:N2} EGP).");

        var today = AppClock.LocalToday;
        var txRef = GenerateTransactionRef(today);

        var payment = new RentPayment
        {
            InvoiceId = invoice.InvoiceId,
            TransactionRef = txRef,
            PaymentDate = today,
            AmountPaid = dto.AmountPaid,
            Method = normalizedMethod,
            Status = "Completed"
        };

        _context.RentPayments.Add(payment);

        var newPaidTotal = completedPaid + dto.AmountPaid;
        invoice.Status = newPaidTotal >= invoice.AmountToPay ? "Paid" : "Partially Paid";

        await _context.SaveChangesAsync();
        await tx.CommitAsync();

        var updatedInvoice = await TenantInvoiceService.LoadInvoiceDetailOrThrowAsync(_context, invoice.InvoiceId);

        return new PayInvoiceResponseDto
        {
            Message = invoice.Status == "Paid"
                ? "Payment completed. Invoice is now fully paid."
                : "Partial payment recorded successfully.",
            Payment = new InvoicePaymentItemDto
            {
                PaymentId = payment.PaymentId,
                TransactionRef = payment.TransactionRef,
                PaymentDate = payment.PaymentDate,
                AmountPaid = payment.AmountPaid,
                Method = payment.Method,
                Status = payment.Status
            },
            Invoice = updatedInvoice
        };
    }

    public async Task<List<LandlordPaymentItemDto>> GetLandlordPaymentsAsync(
        int landlordId,
        int? propertyId = null,
        DateOnly? from = null,
        DateOnly? to = null)
    {
        if (!await _context.Landlords.AnyAsync(l => l.UserId == landlordId))
            throw new ForbiddenException("Access denied. Only landlords can view received rent payments.");

        if (from.HasValue && to.HasValue && from.Value > to.Value)
            throw new BadRequestException("Start date ('from') cannot be after end date ('to').");

        var query = _context.RentPayments
            .AsNoTracking()
            .Where(p =>
                p.Status == "Completed" &&
                p.Invoice.Lease.Application.Property.LandlordId == landlordId);

        if (propertyId.HasValue)
            query = query.Where(p => p.Invoice.Lease.Application.PropertyId == propertyId.Value);

        if (from.HasValue)
            query = query.Where(p => p.PaymentDate >= from.Value);

        if (to.HasValue)
            query = query.Where(p => p.PaymentDate <= to.Value);

        return await query
            .OrderByDescending(p => p.PaymentDate)
            .ThenByDescending(p => p.PaymentId)
            .Select(p => new LandlordPaymentItemDto
            {
                PaymentId = p.PaymentId,
                InvoiceId = p.InvoiceId,
                LeaseId = p.Invoice.LeaseId,
                PropertyId = p.Invoice.Lease.Application.PropertyId,
                PropertyAddress = p.Invoice.Lease.Application.Property.Address,
                District = p.Invoice.Lease.Application.Property.District,
                TenantId = p.Invoice.Lease.Application.TenantId,
                TenantName = p.Invoice.Lease.Application.Tenant.User.Fname + " " + p.Invoice.Lease.Application.Tenant.User.Lname,
                InvoiceType = p.Invoice.Type,
                PaymentDate = p.PaymentDate,
                Method = p.Method,
                TransactionRef = p.TransactionRef,
                AmountPaid = p.AmountPaid,
                Status = p.Status
            })
            .ToListAsync();
    }

    public async Task<List<LandlordOverdueItemDto>> GetLandlordOverdueAsync(int landlordId)
    {
        if (!await _context.Landlords.AnyAsync(l => l.UserId == landlordId))
            throw new ForbiddenException("Access denied. Only landlords can view overdue tenant balances.");

        var today = AppClock.LocalToday;

        var rows = await _context.Invoices
            .AsNoTracking()
            .Where(i =>
                i.Lease.Application.Property.LandlordId == landlordId &&
                (i.Status == "Overdue" ||
                 ((i.Status == "Unpaid" || i.Status == "Partially Paid") && i.DueDate < today)))
            .Select(i => new
            {
                i.InvoiceId,
                i.LeaseId,
                i.Lease.Application.PropertyId,
                PropertyAddress = i.Lease.Application.Property.Address,
                i.Lease.Application.Property.District,
                i.Lease.Application.TenantId,
                TenantName = i.Lease.Application.Tenant.User.Fname + " " + i.Lease.Application.Tenant.User.Lname,
                TenantPhone = i.Lease.Application.Tenant.User.Phone,
                i.Type,
                i.Status,
                i.IssueDate,
                i.DueDate,
                i.AmountToPay,
                PaidAmount = i.RentPayments
                    .Where(p => p.Status == "Completed")
                    .Sum(p => (decimal?)p.AmountPaid) ?? 0m
            })
            .ToListAsync();

        return rows
            .Select(r => new LandlordOverdueItemDto
            {
                InvoiceId = r.InvoiceId,
                LeaseId = r.LeaseId,
                PropertyId = r.PropertyId,
                PropertyAddress = r.PropertyAddress,
                District = r.District,
                TenantId = r.TenantId,
                TenantName = r.TenantName,
                TenantPhone = r.TenantPhone,
                Type = r.Type,
                Status = r.Status == "Unpaid" && r.DueDate < today ? "Overdue" : r.Status,
                IssueDate = r.IssueDate,
                DueDate = r.DueDate,
                DaysOverdue = Math.Max(0, today.DayNumber - r.DueDate.DayNumber),
                AmountToPay = r.AmountToPay,
                PaidAmount = r.PaidAmount,
                BalanceDue = Math.Max(0m, r.AmountToPay - r.PaidAmount)
            })
            .Where(r => r.BalanceDue > 0m)
            .OrderByDescending(r => r.DaysOverdue)
            .ThenByDescending(r => r.BalanceDue)
            .ToList();
    }

    private static string GenerateTransactionRef(DateOnly date)
    {
        var randomHex = Convert.ToHexString(RandomNumberGenerator.GetBytes(4));
        return $"TXN-{date:yyyyMMdd}-{randomHex}";
    }
}

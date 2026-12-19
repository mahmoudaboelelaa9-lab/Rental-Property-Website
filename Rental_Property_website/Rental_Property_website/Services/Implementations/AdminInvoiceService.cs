using System.Data;
using Microsoft.Data.SqlClient;
using Microsoft.EntityFrameworkCore;
using Rental_Property_website.Data;
using Rental_Property_website.DTOs.Billing;
using Rental_Property_website.DTOs.Common;
using Rental_Property_website.Exceptions;
using Rental_Property_website.Models;
using Rental_Property_website.Services.Interfaces;

namespace Rental_Property_website.Services.Implementations
{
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

            var query = _context.Invoices
                .AsNoTracking()
                .AsQueryable();

            if (normalizedStatus != null)
            {
                query = query.Where(i => i.Status == normalizedStatus);
            }

            if (normalizedType != null)
            {
                query = query.Where(i => i.Type == normalizedType);
            }

            if (!string.IsNullOrWhiteSpace(district))
            {
                var normalizedDistrict = district.Trim().ToLower();
                query = query.Where(i => i.Lease.Application.Property.District.ToLower().Contains(normalizedDistrict));
            }

            if (tenantId.HasValue)
            {
                query = query.Where(i => i.Lease.Application.TenantId == tenantId.Value);
            }

            if (leaseId.HasValue)
            {
                query = query.Where(i => i.LeaseId == leaseId.Value);
            }

            var tokens = SearchQueryHelper.Tokenize(search);
            foreach (var rawToken in tokens)
            {
                var token = rawToken;
                query = query.Where(i =>
                    (i.Lease.Application.Tenant.User.Fname + " " + i.Lease.Application.Tenant.User.Lname).ToLower().Contains(token)
                    || i.Lease.Application.Tenant.User.Fname.ToLower().Contains(token)
                    || i.Lease.Application.Tenant.User.Lname.ToLower().Contains(token)
                    || i.Lease.Application.Tenant.User.UserName.ToLower().Contains(token)
                    || i.Lease.Application.Tenant.User.Email.ToLower().Contains(token)
                    || (i.Lease.Application.Property.Landlord.User.Fname + " " + i.Lease.Application.Property.Landlord.User.Lname).ToLower().Contains(token)
                    || i.Lease.Application.Property.Landlord.User.Fname.ToLower().Contains(token)
                    || i.Lease.Application.Property.Landlord.User.Lname.ToLower().Contains(token)
                    || i.Lease.Application.Property.Landlord.User.UserName.ToLower().Contains(token)
                    || i.Lease.Application.Property.Landlord.User.Email.ToLower().Contains(token)
                    || i.Lease.Application.Property.Address.ToLower().Contains(token)
                    || i.Lease.Application.Property.District.ToLower().Contains(token)
                    || i.RentPayments.Any(p => p.TransactionRef != null && p.TransactionRef.ToLower().Contains(token)));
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
                    AmountToPay = i.AmountToPay,
                    PaidAmount = i.RentPayments
                        .Where(p => p.Status == "Completed")
                        .Sum(p => (decimal?)p.AmountPaid) ?? 0m,
                    BalanceDue = i.AmountToPay - (i.RentPayments
                        .Where(p => p.Status == "Completed")
                        .Sum(p => (decimal?)p.AmountPaid) ?? 0m)
                })
                .ToListAsync(ct);

            foreach (var item in items)
            {
                if (string.Equals(item.Status, "Cancelled", StringComparison.OrdinalIgnoreCase) || item.BalanceDue < 0m)
                {
                    item.BalanceDue = 0m;
                }
                else
                {
                    item.BalanceDue = Math.Round(item.BalanceDue, 2);
                }
            }

            return PagedResult<AdminInvoiceItemDto>.Create(items, totalCount, safePage, safePageSize);
        }

        public async Task<InvoiceDetailDto> UpdateInvoiceStatusAsync(
            int invoiceId,
            int adminId,
            UpdateInvoiceStatusDto dto,
            CancellationToken ct = default)
        {
            var isAdmin = await _context.Admins
                .AsNoTracking()
                .AnyAsync(a => a.UserId == adminId, ct);

            if (!isAdmin)
            {
                throw new ForbiddenException("Access denied. Only admins can update invoice status.");
            }

            var normalizedStatus = TenantInvoiceService.NormalizeStatus(dto.Status);
            if (normalizedStatus == null)
            {
                throw new BadRequestException("Invoice status is required.");
            }

            await using var tx = await _context.Database.BeginTransactionAsync(ct);

            await _context.Database.ExecuteSqlRawAsync(
                "SELECT [Invoice_ID] FROM [dbo].[Invoices] WITH (UPDLOCK, HOLDLOCK) WHERE [Invoice_ID] = @InvoiceId",
                new object[] { new SqlParameter("@InvoiceId", SqlDbType.Int) { Value = invoiceId } },
                ct);

            var invoice = await _context.Invoices
                .Include(i => i.RentPayments)
                .FirstOrDefaultAsync(i => i.InvoiceId == invoiceId, ct);

            if (invoice == null)
            {
                throw new NotFoundException("Invoice not found.");
            }

            var completedPaid = invoice.RentPayments
                .Where(p => p.Status == "Completed")
                .Sum(p => p.AmountPaid);

            if (normalizedStatus == "Cancelled" && completedPaid > 0m)
            {
                throw new BadRequestException("Cannot cancel an invoice that has completed payments. Refund the completed payment(s) first.");
            }

            if (normalizedStatus == "Paid" && completedPaid < invoice.AmountToPay)
            {
                throw new BadRequestException($"Cannot mark invoice as Paid while balance due ({invoice.AmountToPay - completedPaid:N2} EGP) remains unpaid.");
            }

            if (normalizedStatus == "Partially Paid" && (completedPaid <= 0m || completedPaid >= invoice.AmountToPay))
            {
                throw new BadRequestException("Invoice can only be set to Partially Paid when completed payments cover part of the amount due.");
            }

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
            var isAdmin = await _context.Admins
                .AsNoTracking()
                .AnyAsync(a => a.UserId == adminId, ct);

            if (!isAdmin)
            {
                throw new ForbiddenException("Access denied. Only admins can mark payments as refunded.");
            }

            var targetInvoiceId = await _context.RentPayments
                .AsNoTracking()
                .Where(p => p.PaymentId == paymentId)
                .Select(p => (int?)p.InvoiceId)
                .FirstOrDefaultAsync(ct);

            if (!targetInvoiceId.HasValue)
            {
                throw new NotFoundException("Payment record not found.");
            }

            await using var tx = await _context.Database.BeginTransactionAsync(ct);

            await _context.Database.ExecuteSqlRawAsync(
                "SELECT [Invoice_ID] FROM [dbo].[Invoices] WITH (UPDLOCK, HOLDLOCK) WHERE [Invoice_ID] = @InvoiceId",
                new object[] { new SqlParameter("@InvoiceId", SqlDbType.Int) { Value = targetInvoiceId.Value } },
                ct);

            var payment = await _context.RentPayments
                .Include(p => p.Invoice)
                    .ThenInclude(i => i.RentPayments)
                .FirstOrDefaultAsync(p => p.PaymentId == paymentId, ct);

            if (payment == null)
            {
                throw new NotFoundException("Payment record not found.");
            }

            if (payment.Status != "Completed")
            {
                throw new BadRequestException($"Only completed payments can be marked as Refunded (Current status: {payment.Status}).");
            }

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
            {
                return "Cancelled";
            }

            if (completedPaid >= amountToPay)
            {
                return "Paid";
            }

            if (completedPaid > 0m)
            {
                return "Partially Paid";
            }

            if (dueDate < today)
            {
                return "Overdue";
            }

            return "Unpaid";
        }
    }
}

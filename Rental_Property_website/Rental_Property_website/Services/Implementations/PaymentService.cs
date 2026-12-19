using System.Data;
using System.Security.Cryptography;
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
    public class PaymentService : IPaymentService
    {
        private static readonly HashSet<string> ValidPaymentMethods = new HashSet<string>(StringComparer.OrdinalIgnoreCase)
        {
            "Bank Transfer", "Credit Card", "Debit Card", "Cash", "Digital Wallet"
        };

        private static readonly HashSet<string> PayableInvoiceStatuses = new HashSet<string>(StringComparer.OrdinalIgnoreCase)
        {
            "Unpaid", "Partially Paid", "Overdue"
        };

        private readonly AppDbContext _context;
        private readonly ILogger<PaymentService> _logger;

        public PaymentService(AppDbContext context, ILogger<PaymentService> logger)
        {
            _context = context;
            _logger = logger;
        }

        public async Task<PayInvoiceResponseDto> PayInvoiceAsync(
            int invoiceId,
            int tenantId,
            PayInvoiceDto dto,
            CancellationToken ct = default)
        {
            var isTenant = await _context.Tenants
                .AsNoTracking()
                .AnyAsync(t => t.UserId == tenantId, ct);

            if (!isTenant)
            {
                throw new ForbiddenException("Access denied. Only tenants can pay rental invoices.");
            }

            var normalizedMethod = ValidPaymentMethods
                .FirstOrDefault(m => m.Equals(dto.Method.Trim(), StringComparison.OrdinalIgnoreCase));

            if (normalizedMethod == null)
            {
                throw new BadRequestException("Invalid payment method. Allowed: Bank Transfer, Credit Card, Debit Card, Cash, Digital Wallet.");
            }

            if (dto.AmountPaid <= 0m || dto.AmountPaid > 1000000m)
            {
                throw new BadRequestException("Payment amount must be between 0.01 and 1,000,000 EGP.");
            }

            await using var tx = await _context.Database.BeginTransactionAsync(ct);

            // Lock target invoice row inside transaction so concurrent payments cannot double-pay or exceed BalanceDue.
            await _context.Database.ExecuteSqlRawAsync(
                "SELECT [Invoice_ID] FROM [dbo].[Invoices] WITH (UPDLOCK, HOLDLOCK) WHERE [Invoice_ID] = @InvoiceId",
                new object[] { new SqlParameter("@InvoiceId", SqlDbType.Int) { Value = invoiceId } },
                ct);

            var invoice = await _context.Invoices
                .Include(i => i.Lease)
                    .ThenInclude(l => l.Application)
                .Include(i => i.RentPayments)
                .FirstOrDefaultAsync(i => i.InvoiceId == invoiceId, ct);

            if (invoice == null)
            {
                throw new NotFoundException("Invoice not found.");
            }

            if (invoice.Lease.Application.TenantId != tenantId)
            {
                throw new ForbiddenException("Access denied. You can only pay your own invoices.");
            }

            if (!PayableInvoiceStatuses.Contains(invoice.Status))
            {
                throw new BadRequestException($"This invoice cannot be paid (Current status: {invoice.Status}).");
            }

            var completedPaid = invoice.RentPayments
                .Where(p => p.Status == "Completed")
                .Sum(p => p.AmountPaid);

            var balanceDue = invoice.AmountToPay - completedPaid;
            if (balanceDue <= 0m)
            {
                throw new BadRequestException("This invoice has no remaining balance due.");
            }

            if (dto.AmountPaid > balanceDue)
            {
                throw new BadRequestException($"Payment amount ({dto.AmountPaid:N2} EGP) exceeds the remaining balance due ({balanceDue:N2} EGP).");
            }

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
            if (newPaidTotal >= invoice.AmountToPay)
            {
                invoice.Status = "Paid";
            }
            else
            {
                invoice.Status = "Partially Paid";
            }

            await _context.SaveChangesAsync(ct);
            await tx.CommitAsync(ct);

            _logger.LogInformation(
                "Tenant {TenantId} recorded payment {PaymentId} ({TxRef}) of {Amount} EGP via {Method} on Invoice {InvoiceId} (NewStatus: {Status}).",
                tenantId,
                payment.PaymentId,
                payment.TransactionRef,
                payment.AmountPaid,
                payment.Method,
                invoice.InvoiceId,
                invoice.Status);

            var updatedInvoice = await TenantInvoiceService.LoadInvoiceDetailOrThrowAsync(_context, invoice.InvoiceId, ct);

            var message = "Partial payment recorded successfully.";
            if (invoice.Status == "Paid")
            {
                message = "Payment completed. Invoice is now fully paid.";
            }

            return new PayInvoiceResponseDto
            {
                Message = message,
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

        public async Task<PagedResult<LandlordPaymentItemDto>> GetLandlordPaymentsAsync(
            int landlordId,
            int? propertyId,
            DateOnly? from,
            DateOnly? to,
            PaginationParams paging,
            CancellationToken ct = default)
        {
            var isLandlord = await _context.Landlords
                .AsNoTracking()
                .AnyAsync(l => l.UserId == landlordId, ct);

            if (!isLandlord)
            {
                throw new ForbiddenException("Access denied. Only landlords can view received rent payments.");
            }

            if (from.HasValue && to.HasValue && from.Value > to.Value)
            {
                throw new BadRequestException("Start date ('from') cannot be after end date ('to').");
            }

            if (propertyId.HasValue)
            {
                var ownerId = await _context.RentalProperties
                    .AsNoTracking()
                    .Where(p => p.PropertyId == propertyId.Value)
                    .Select(p => (int?)p.LandlordId)
                    .FirstOrDefaultAsync(ct);

                if (ownerId == null)
                {
                    throw new NotFoundException("Property not found.");
                }

                if (ownerId.Value != landlordId)
                {
                    throw new ForbiddenException("Access denied. You can only filter payments for your own properties.");
                }
            }

            var query = _context.RentPayments
                .AsNoTracking()
                .Where(p =>
                    p.Status == "Completed"
                    && p.Invoice.Lease.Application.Property.LandlordId == landlordId);

            if (propertyId.HasValue)
            {
                query = query.Where(p => p.Invoice.Lease.Application.PropertyId == propertyId.Value);
            }

            if (from.HasValue)
            {
                query = query.Where(p => p.PaymentDate >= from.Value);
            }

            if (to.HasValue)
            {
                query = query.Where(p => p.PaymentDate <= to.Value);
            }

            var totalCount = await query.CountAsync(ct);
            var items = await query
                .OrderByDescending(p => p.PaymentDate)
                .ThenByDescending(p => p.PaymentId)
                .Skip(paging.Skip)
                .Take(paging.PageSize)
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
                .ToListAsync(ct);

            return PagedResult<LandlordPaymentItemDto>.Create(items, totalCount, paging.PageNumber, paging.PageSize);
        }

        public async Task<PagedResult<LandlordOverdueItemDto>> GetLandlordOverdueAsync(
            int landlordId,
            PaginationParams paging,
            CancellationToken ct = default)
        {
            var isLandlord = await _context.Landlords
                .AsNoTracking()
                .AnyAsync(l => l.UserId == landlordId, ct);

            if (!isLandlord)
            {
                throw new ForbiddenException("Access denied. Only landlords can view overdue tenant balances.");
            }

            var today = AppClock.LocalToday;

            var rows = await _context.Invoices
                .AsNoTracking()
                .Where(i =>
                    i.Lease.Application.Property.LandlordId == landlordId
                    && (i.Status == "Overdue"
                        || ((i.Status == "Unpaid" || i.Status == "Partially Paid") && i.DueDate < today)))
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
                .ToListAsync(ct);

            var overdueList = new List<LandlordOverdueItemDto>();
            foreach (var r in rows)
            {
                var balanceDue = Math.Max(0m, r.AmountToPay - r.PaidAmount);
                if (balanceDue <= 0m)
                {
                    continue;
                }

                var effectiveStatus = r.Status;
                if (r.Status == "Unpaid" && r.DueDate < today)
                {
                    effectiveStatus = "Overdue";
                }

                overdueList.Add(new LandlordOverdueItemDto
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
                    Status = effectiveStatus,
                    IssueDate = r.IssueDate,
                    DueDate = r.DueDate,
                    DaysOverdue = Math.Max(0, today.DayNumber - r.DueDate.DayNumber),
                    AmountToPay = r.AmountToPay,
                    PaidAmount = r.PaidAmount,
                    BalanceDue = balanceDue
                });
            }

            overdueList = overdueList
                .OrderByDescending(r => r.DaysOverdue)
                .ThenByDescending(r => r.BalanceDue)
                .ToList();

            var pageItems = overdueList
                .Skip(paging.Skip)
                .Take(paging.PageSize)
                .ToList();

            return PagedResult<LandlordOverdueItemDto>.Create(pageItems, overdueList.Count, paging.PageNumber, paging.PageSize);
        }

        private static string GenerateTransactionRef(DateOnly date)
        {
            var randomHex = Convert.ToHexString(RandomNumberGenerator.GetBytes(4));
            return $"TXN-{date:yyyyMMdd}-{randomHex}";
        }
    }
}

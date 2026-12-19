using System.Data;
using Microsoft.Data.SqlClient;
using Microsoft.EntityFrameworkCore;
using Rental_Property_website.Data;
using Rental_Property_website.DTOs.Billing;
using Rental_Property_website.DTOs.Common;
using Rental_Property_website.Exceptions;
using Rental_Property_website.Services.Interfaces;

namespace Rental_Property_website.Services.Implementations
{
    public class TenantInvoiceService : ITenantInvoiceService
    {
        internal static readonly HashSet<string> ValidInvoiceStatuses = new HashSet<string>(StringComparer.OrdinalIgnoreCase)
        {
            "Unpaid", "Paid", "Partially Paid", "Overdue", "Cancelled"
        };

        internal static readonly HashSet<string> ValidInvoiceTypes = new HashSet<string>(StringComparer.OrdinalIgnoreCase)
        {
            "Monthly Rent", "Security Deposit", "Penalty Adjustment", "Inspection Settlement", "Utility"
        };

        private readonly AppDbContext _context;

        public TenantInvoiceService(AppDbContext context)
        {
            _context = context;
        }

        internal static string? NormalizeStatus(string? status)
        {
            if (string.IsNullOrWhiteSpace(status))
            {
                return null;
            }

            var match = ValidInvoiceStatuses
                .FirstOrDefault(s => s.Equals(status.Trim(), StringComparison.OrdinalIgnoreCase));

            if (match == null)
            {
                throw new BadRequestException("Invalid invoice status. Allowed: Unpaid, Paid, Partially Paid, Overdue, Cancelled.");
            }

            return match;
        }

        internal static string? NormalizeType(string? type)
        {
            if (string.IsNullOrWhiteSpace(type))
            {
                return null;
            }

            var match = ValidInvoiceTypes
                .FirstOrDefault(t => t.Equals(type.Trim(), StringComparison.OrdinalIgnoreCase));

            if (match == null)
            {
                throw new BadRequestException("Invalid invoice type. Allowed: Monthly Rent, Security Deposit, Penalty Adjustment, Inspection Settlement, Utility.");
            }

            return match;
        }

        public async Task<PagedResult<TenantInvoiceItemDto>> GetMyInvoicesAsync(
            int tenantId,
            string? status,
            string? type,
            PaginationParams paging,
            CancellationToken ct = default)
        {
            var isTenant = await _context.Tenants
                .AsNoTracking()
                .AnyAsync(t => t.UserId == tenantId, ct);

            if (!isTenant)
            {
                throw new ForbiddenException("Access denied. Invoices are strictly available to Tenants.");
            }

            var normalizedStatus = NormalizeStatus(status);
            var normalizedType = NormalizeType(type);

            var tenantParam = new SqlParameter("@Tenant_ID", SqlDbType.Int) { Value = tenantId };
            var statusParam = new SqlParameter("@Status", SqlDbType.NVarChar, 30)
            {
                Value = (object?)normalizedStatus ?? DBNull.Value
            };
            var typeParam = new SqlParameter("@Type", SqlDbType.NVarChar, 30)
            {
                Value = (object?)normalizedType ?? DBNull.Value
            };

            var allRows = await _context.Database
                .SqlQueryRaw<TenantInvoiceItemDto>(
                    "EXEC [dbo].[sp_Tenant_GetInvoices] @Tenant_ID, @Status, @Type",
                    tenantParam,
                    statusParam,
                    typeParam)
                .ToListAsync(ct);

            foreach (var row in allRows)
            {
                if (string.Equals(row.Status, "Cancelled", StringComparison.OrdinalIgnoreCase) || row.BalanceDue < 0m)
                {
                    row.BalanceDue = 0m;
                }
                else
                {
                    row.BalanceDue = Math.Round(row.BalanceDue, 2);
                }
            }

            var pageItems = allRows
                .Skip(paging.Skip)
                .Take(paging.PageSize)
                .ToList();

            return PagedResult<TenantInvoiceItemDto>.Create(pageItems, allRows.Count, paging.PageNumber, paging.PageSize);
        }

        public async Task<InvoiceDetailDto> GetInvoiceByIdAsync(
            int invoiceId,
            int callerUserId,
            string callerRole,
            CancellationToken ct = default)
        {
            var invoice = await LoadInvoiceDetailOrThrowAsync(_context, invoiceId, ct);

            var isAdmin = string.Equals(callerRole, "Admin", StringComparison.OrdinalIgnoreCase);
            var isTenantOwner = string.Equals(callerRole, "Tenant", StringComparison.OrdinalIgnoreCase)
                && invoice.TenantId == callerUserId;
            var isLandlordOwner = string.Equals(callerRole, "Landlord", StringComparison.OrdinalIgnoreCase)
                && invoice.LandlordId == callerUserId;

            if (!isAdmin && !isTenantOwner && !isLandlordOwner)
            {
                throw new ForbiddenException("Access denied. You do not have permission to view this invoice.");
            }

            return invoice;
        }

        internal static async Task<InvoiceDetailDto> LoadInvoiceDetailOrThrowAsync(
            AppDbContext context,
            int invoiceId,
            CancellationToken ct = default)
        {
            var detail = await context.Invoices
                .AsNoTracking()
                .Where(i => i.InvoiceId == invoiceId)
                .Select(i => new InvoiceDetailDto
                {
                    InvoiceId = i.InvoiceId,
                    LeaseId = i.LeaseId,
                    PropertyId = i.Lease.Application.PropertyId,
                    PropertyAddress = i.Lease.Application.Property.Address,
                    District = i.Lease.Application.Property.District,
                    TenantId = i.Lease.Application.TenantId,
                    TenantName = i.Lease.Application.Tenant.User.Fname + " " + i.Lease.Application.Tenant.User.Lname,
                    LandlordId = i.Lease.Application.Property.LandlordId,
                    LandlordName = i.Lease.Application.Property.Landlord.User.Fname + " " + i.Lease.Application.Property.Landlord.User.Lname,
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
                        .Sum(p => (decimal?)p.AmountPaid) ?? 0m),
                    Payments = i.RentPayments
                        .OrderByDescending(p => p.PaymentDate)
                        .ThenByDescending(p => p.PaymentId)
                        .Select(p => new InvoicePaymentItemDto
                        {
                            PaymentId = p.PaymentId,
                            TransactionRef = p.TransactionRef,
                            PaymentDate = p.PaymentDate,
                            AmountPaid = p.AmountPaid,
                            Method = p.Method,
                            Status = p.Status
                        })
                        .ToList(),
                    Penalties = i.Penalties
                        .OrderByDescending(p => p.IssuedAt)
                        .ThenByDescending(p => p.PenaltyId)
                        .Select(p => new InvoicePenaltyAuditDto
                        {
                            PenaltyId = p.PenaltyId,
                            Type = p.Type,
                            Amount = p.Amount,
                            Reason = p.Reason,
                            Source = p.Source,
                            IssuedAt = p.IssuedAt,
                            AdminName = p.Admin.User.Fname + " " + p.Admin.User.Lname,
                            ComplaintId = p.ComplaintId
                        })
                        .ToList()
                })
                .FirstOrDefaultAsync(ct);

            if (detail == null)
            {
                throw new NotFoundException("Invoice not found.");
            }

            if (string.Equals(detail.Status, "Cancelled", StringComparison.OrdinalIgnoreCase) || detail.BalanceDue < 0m)
            {
                detail.BalanceDue = 0m;
            }
            else
            {
                detail.BalanceDue = Math.Round(detail.BalanceDue, 2);
            }

            return detail;
        }
    }
}

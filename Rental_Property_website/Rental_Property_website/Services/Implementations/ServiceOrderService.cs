using System.Data;
using Microsoft.Data.SqlClient;
using Microsoft.EntityFrameworkCore;
using Rental_Property_website.Data;
using Rental_Property_website.DTOs.Common;
using Rental_Property_website.DTOs.Marketplace;
using Rental_Property_website.Exceptions;
using Rental_Property_website.Models;
using Rental_Property_website.Services.Interfaces;

namespace Rental_Property_website.Services.Implementations
{
    public class ServiceOrderService : IServiceOrderService
    {
        private static readonly Dictionary<string, string> ValidStatuses = new Dictionary<string, string>(StringComparer.OrdinalIgnoreCase)
        {
            ["Pending"] = "Pending",
            ["Confirmed"] = "Confirmed",
            ["In Progress"] = "In Progress",
            ["Completed"] = "Completed",
            ["Cancelled"] = "Cancelled"
        };

        private static readonly Dictionary<string, HashSet<string>> AllowedTransitions = new Dictionary<string, HashSet<string>>(StringComparer.OrdinalIgnoreCase)
        {
            ["Pending"] = new HashSet<string>(StringComparer.OrdinalIgnoreCase) { "Confirmed", "Cancelled" },
            ["Confirmed"] = new HashSet<string>(StringComparer.OrdinalIgnoreCase) { "In Progress", "Cancelled" },
            ["In Progress"] = new HashSet<string>(StringComparer.OrdinalIgnoreCase) { "Completed", "Cancelled" },
            ["Completed"] = new HashSet<string>(StringComparer.OrdinalIgnoreCase),
            ["Cancelled"] = new HashSet<string>(StringComparer.OrdinalIgnoreCase)
        };

        private readonly AppDbContext _context;
        private readonly ILogger<ServiceOrderService> _logger;

        public ServiceOrderService(AppDbContext context, ILogger<ServiceOrderService> logger)
        {
            _context = context;
            _logger = logger;
        }

        public async Task<List<LandlordMaintenanceOptionDto>> GetLinkableMaintenanceRequestsAsync(
            int landlordId,
            CancellationToken ct = default)
        {
            var isLandlord = await _context.Landlords
                .AsNoTracking()
                .AnyAsync(l => l.UserId == landlordId, ct);

            if (!isLandlord)
            {
                throw new ForbiddenException("Access denied. Only landlords can view linkable maintenance requests.");
            }

            return await _context.MaintenanceRequests
                .AsNoTracking()
                .Where(m =>
                    m.Lease != null
                    && m.Lease.Application.Property.LandlordId == landlordId
                    && m.ServiceOrder == null
                    && (m.Status == "Open" || m.Status == "In Progress"))
                .OrderByDescending(m => m.RequestDate)
                .ThenByDescending(m => m.ReqId)
                .Take(100)
                .Select(m => new LandlordMaintenanceOptionDto
                {
                    ReqId = m.ReqId,
                    PropertyAddress = m.Lease!.Application.Property.Address,
                    District = m.Lease.Application.Property.District,
                    TenantName = m.Tenant.User.Fname + " " + m.Tenant.User.Lname,
                    Description = m.Description,
                    Status = m.Status,
                    RequestDate = m.RequestDate
                })
                .ToListAsync(ct);
        }

        public async Task<ServiceOrderDto> CreateOrderAsync(
            int landlordId,
            CreateServiceOrderDto dto,
            CancellationToken ct = default)
        {
            var isLandlord = await _context.Landlords
                .AsNoTracking()
                .AnyAsync(l => l.UserId == landlordId, ct);

            if (!isLandlord)
            {
                throw new ForbiddenException("Access denied. Only landlords can place service orders.");
            }

            if (dto.Items == null || dto.Items.Count == 0)
            {
                throw new BadRequestException("At least one service package must be included in the order.");
            }

            var groupedItems = dto.Items
                .GroupBy(i => i.PackageId)
                .Select(g => new
                {
                    PackageId = g.Key,
                    Quantity = g.Sum(x => x.Quantity)
                })
                .ToList();

            if (groupedItems.Any(i => i.PackageId <= 0))
            {
                throw new BadRequestException("Every order item must reference a valid service package.");
            }

            if (groupedItems.Any(i => i.Quantity < 1 || i.Quantity > 1000))
            {
                throw new BadRequestException("Quantity for each service package must be between 1 and 1,000.");
            }

            var packageIds = groupedItems.Select(i => i.PackageId).ToList();
            var packages = await _context.ServicePackages
                .AsNoTracking()
                .Where(p => packageIds.Contains(p.PackageId))
                .ToDictionaryAsync(p => p.PackageId, ct);

            if (packages.Count != packageIds.Count)
            {
                throw new NotFoundException("One or more selected service packages do not exist.");
            }

            var inactivePackage = packages.Values.FirstOrDefault(p => !p.IsActive);
            if (inactivePackage != null)
            {
                throw new BadRequestException($"Service package '{inactivePackage.Title}' is currently inactive and cannot be ordered.");
            }

            if (dto.MaintenanceReqId.HasValue)
            {
                var reqInfo = await _context.MaintenanceRequests
                    .AsNoTracking()
                    .Where(m => m.ReqId == dto.MaintenanceReqId.Value)
                    .Select(m => new
                    {
                        m.ReqId,
                        m.Status,
                        LandlordId = m.Lease != null ? (int?)m.Lease.Application.Property.LandlordId : null,
                        HasOrder = m.ServiceOrder != null
                    })
                    .FirstOrDefaultAsync(ct);

                if (reqInfo == null)
                {
                    throw new NotFoundException("Referenced maintenance request was not found.");
                }

                if (reqInfo.LandlordId != landlordId)
                {
                    throw new ForbiddenException("Access denied. You can only link maintenance requests from your own properties.");
                }

                if (reqInfo.HasOrder)
                {
                    throw new ConflictException("This maintenance request already has a linked service order.");
                }

                if (reqInfo.Status == "Closed" || reqInfo.Status == "Resolved")
                {
                    throw new BadRequestException($"Cannot link a new service order to a {reqInfo.Status.ToLower()} maintenance request.");
                }
            }

            await using var tx = await _context.Database.BeginTransactionAsync(ct);

            var order = new ServiceOrder
            {
                LandlordId = landlordId,
                MaintenanceReqId = dto.MaintenanceReqId,
                OrderDate = AppClock.LocalToday,
                Status = "Pending"
            };

            _context.ServiceOrders.Add(order);
            await _context.SaveChangesAsync(ct);

            foreach (var item in groupedItems)
            {
                var pkg = packages[item.PackageId];
                _context.OrderItems.Add(new OrderItem
                {
                    OrderId = order.OrderId,
                    PackageId = item.PackageId,
                    Quantity = item.Quantity,
                    Price = pkg.Price
                });
            }

            await _context.SaveChangesAsync(ct);
            await tx.CommitAsync(ct);

            _logger.LogInformation(
                "Landlord {LandlordId} created ServiceOrder {OrderId} ({ItemsCount} items, MaintReq={MaintReqId}).",
                landlordId,
                order.OrderId,
                groupedItems.Count,
                dto.MaintenanceReqId);

            return await LoadOrderByIdAsync(order.OrderId, ct);
        }

        public async Task<PagedResult<ServiceOrderDto>> GetLandlordOrdersAsync(
            int landlordId,
            string? status,
            PaginationParams paging,
            CancellationToken ct = default)
        {
            var isLandlord = await _context.Landlords
                .AsNoTracking()
                .AnyAsync(l => l.UserId == landlordId, ct);

            if (!isLandlord)
            {
                throw new ForbiddenException("Access denied. Only landlords can view landlord service orders.");
            }

            var query = _context.ServiceOrders
                .AsNoTracking()
                .Where(o => o.LandlordId == landlordId);

            if (!string.IsNullOrWhiteSpace(status))
            {
                if (!ValidStatuses.TryGetValue(status.Trim(), out var normalizedStatus))
                {
                    throw new BadRequestException("Invalid service order status filter.");
                }

                query = query.Where(o => o.Status == normalizedStatus);
            }

            var totalCount = await query.CountAsync(ct);
            var items = await ProjectOrders(query)
                .OrderByDescending(o => o.OrderDate)
                .ThenByDescending(o => o.OrderId)
                .Skip(paging.Skip)
                .Take(paging.PageSize)
                .ToListAsync(ct);

            return PagedResult<ServiceOrderDto>.Create(items, totalCount, paging.PageNumber, paging.PageSize);
        }

        public async Task<ServiceOrderDto> GetOrderByIdAsync(
            int orderId,
            int callerUserId,
            string callerRole,
            CancellationToken ct = default)
        {
            var order = await LoadOrderByIdAsync(orderId, ct);
            var isAdmin = callerRole.Equals("Admin", StringComparison.OrdinalIgnoreCase);
            var isOwner = callerRole.Equals("Landlord", StringComparison.OrdinalIgnoreCase) && order.LandlordId == callerUserId;

            if (!isAdmin && !isOwner)
            {
                throw new ForbiddenException("Access denied. You do not have permission to view this service order.");
            }

            return order;
        }

        public async Task<ServiceOrderDto> UpdateOrderStatusAsync(
            int orderId,
            int callerUserId,
            string callerRole,
            UpdateServiceOrderStatusDto dto,
            CancellationToken ct = default)
        {
            if (!ValidStatuses.TryGetValue(dto.Status?.Trim() ?? string.Empty, out var targetStatus))
            {
                throw new BadRequestException("Invalid status. Allowed: Pending, Confirmed, In Progress, Completed, Cancelled.");
            }

            await using var tx = await _context.Database.BeginTransactionAsync(ct);

            await _context.Database.ExecuteSqlRawAsync(
                "SELECT [Order_ID] FROM [dbo].[Service_Order] WITH (UPDLOCK, HOLDLOCK) WHERE [Order_ID] = @OrderId",
                new object[] { new SqlParameter("@OrderId", SqlDbType.Int) { Value = orderId } },
                ct);

            var order = await _context.ServiceOrders
                .Include(o => o.OrderItems)
                    .ThenInclude(oi => oi.Package)
                .Include(o => o.Expense)
                .Include(o => o.MaintenanceReq)
                    .ThenInclude(m => m!.Lease)
                        .ThenInclude(l => l!.Application)
                            .ThenInclude(a => a.Property)
                .FirstOrDefaultAsync(o => o.OrderId == orderId, ct);

            if (order == null)
            {
                throw new NotFoundException("Service order not found.");
            }

            var isAdmin = callerRole.Equals("Admin", StringComparison.OrdinalIgnoreCase);
            var isOwner = callerRole.Equals("Landlord", StringComparison.OrdinalIgnoreCase) && order.LandlordId == callerUserId;
            if (!isAdmin && !isOwner)
            {
                throw new ForbiddenException("Access denied. You can only manage your own service orders.");
            }

            if (order.Status.Equals(targetStatus, StringComparison.OrdinalIgnoreCase))
            {
                throw new BadRequestException($"Service order is already '{order.Status}'.");
            }

            if (!AllowedTransitions.TryGetValue(order.Status, out var allowedNext) || !allowedNext.Contains(targetStatus))
            {
                throw new BadRequestException($"Cannot change service order status from '{order.Status}' to '{targetStatus}'.");
            }

            order.Status = targetStatus;

            if (targetStatus == "Completed")
            {
                var totalAmount = order.OrderItems.Sum(oi => oi.Quantity * oi.Price);
                if (totalAmount > 0m && order.Expense == null)
                {
                    var today = AppClock.LocalToday;
                    var packageNames = string.Join(", ", order.OrderItems.Select(oi => $"{oi.Package.Title} x{oi.Quantity}"));

                    if (order.MaintenanceReqId.HasValue && order.MaintenanceReq != null)
                    {
                        var propLandlordId = order.MaintenanceReq.Lease?.Application.Property.LandlordId;
                        if (propLandlordId.HasValue && propLandlordId.Value != order.LandlordId)
                        {
                            throw new ForbiddenException("Linked maintenance request does not belong to this landlord.");
                        }

                        string desc;
                        if (string.IsNullOrWhiteSpace(packageNames))
                        {
                            desc = $"Service order for maintenance: {order.MaintenanceReq.Description}";
                        }
                        else
                        {
                            desc = $"Service order ({packageNames}) for maintenance: {order.MaintenanceReq.Description}";
                        }

                        if (desc.Length > 500)
                        {
                            desc = desc.Substring(0, 500);
                        }

                        await _context.SaveChangesAsync(ct);

                        var spAmountParam = new SqlParameter("@Amount", SqlDbType.Decimal)
                        {
                            Precision = 12,
                            Scale = 2,
                            Value = totalAmount
                        };
                        var spExpenseIdParam = new SqlParameter("@Expense_ID", SqlDbType.Int)
                        {
                            Direction = ParameterDirection.Output
                        };

                        await _context.Database.ExecuteSqlRawAsync(
                            "EXEC [dbo].[sp_Maintenance_RecordCost] @Req_ID, @Amount, @Description, @Order_ID, @Resolution_Method, @Mark_Resolved, @Expense_ID OUTPUT",
                            new object[]
                            {
                                new SqlParameter("@Req_ID", SqlDbType.Int) { Value = order.MaintenanceReqId.Value },
                                spAmountParam,
                                new SqlParameter("@Description", SqlDbType.NVarChar, 500) { Value = desc },
                                new SqlParameter("@Order_ID", SqlDbType.Int) { Value = order.OrderId },
                                new SqlParameter("@Resolution_Method", SqlDbType.NVarChar, 200) { Value = "Internal Service Order" },
                                new SqlParameter("@Mark_Resolved", SqlDbType.Bit) { Value = true },
                                spExpenseIdParam
                            },
                            ct);
                    }
                    else
                    {
                        string desc;
                        if (string.IsNullOrWhiteSpace(packageNames))
                        {
                            desc = "Completed landlord service order";
                        }
                        else
                        {
                            desc = $"Service order completed: {packageNames}";
                        }

                        if (desc.Length > 500)
                        {
                            desc = desc.Substring(0, 500);
                        }

                        _context.Expenses.Add(new Expense
                        {
                            LandlordId = order.LandlordId,
                            OrderId = order.OrderId,
                            MaintenanceReqId = null,
                            PenaltyId = null,
                            Category = "Service Order",
                            ExpenseDate = today,
                            Amount = totalAmount,
                            Description = desc
                        });
                    }
                }
            }

            await _context.SaveChangesAsync(ct);
            await tx.CommitAsync(ct);

            _logger.LogInformation(
                "User {UserId} ({Role}) transitioned ServiceOrder {OrderId} to {Status}.",
                callerUserId,
                callerRole,
                orderId,
                targetStatus);

            return await LoadOrderByIdAsync(order.OrderId, ct);
        }

        private async Task<ServiceOrderDto> LoadOrderByIdAsync(int orderId, CancellationToken ct)
        {
            var orderQuery = _context.ServiceOrders
                .AsNoTracking()
                .Where(o => o.OrderId == orderId);

            var dto = await ProjectOrders(orderQuery).FirstOrDefaultAsync(ct);
            if (dto == null)
            {
                throw new NotFoundException("Service order not found.");
            }

            return dto;
        }

        private static IQueryable<ServiceOrderDto> ProjectOrders(IQueryable<ServiceOrder> query)
        {
            return query.Select(o => new ServiceOrderDto
            {
                OrderId = o.OrderId,
                LandlordId = o.LandlordId,
                LandlordName = o.Landlord.User.Fname + " " + o.Landlord.User.Lname,
                MaintenanceReqId = o.MaintenanceReqId,
                MaintenanceSummary = o.MaintenanceReq != null ? o.MaintenanceReq.Description : null,
                PropertyAddress = o.MaintenanceReq != null && o.MaintenanceReq.Lease != null
                    ? o.MaintenanceReq.Lease.Application.Property.Address
                    : null,
                District = o.MaintenanceReq != null && o.MaintenanceReq.Lease != null
                    ? o.MaintenanceReq.Lease.Application.Property.District
                    : null,
                OrderDate = o.OrderDate,
                Status = o.Status,
                TotalAmount = o.OrderItems.Sum(oi => (decimal?)(oi.Quantity * oi.Price)) ?? 0m,
                TotalItemsCount = o.OrderItems.Sum(oi => (int?)oi.Quantity) ?? 0,
                ExpenseId = o.Expense != null ? (int?)o.Expense.ExpenseId : null,
                Items = o.OrderItems
                    .OrderBy(oi => oi.Package.Title)
                    .Select(oi => new ServiceOrderItemDto
                    {
                        PackageId = oi.PackageId,
                        PackageTitle = oi.Package.Title,
                        ServiceCategory = oi.Package.ServiceCategory,
                        EstimatedTime = oi.Package.EstimatedTime,
                        Quantity = oi.Quantity,
                        UnitPrice = oi.Price,
                        LineTotal = oi.Quantity * oi.Price
                    })
                    .ToList()
            });
        }
    }
}

using Microsoft.EntityFrameworkCore;
using Rental_Property_website.Data;
using Rental_Property_website.DTOs.Common;
using Rental_Property_website.DTOs.Governance;
using Rental_Property_website.Exceptions;
using Rental_Property_website.Models;
using Rental_Property_website.Services.Interfaces;

namespace Rental_Property_website.Services.Implementations
{
    public class ComplaintService : IComplaintService
    {
        private static readonly Dictionary<string, string> ValidStatuses = new Dictionary<string, string>(StringComparer.OrdinalIgnoreCase)
        {
            ["Open"] = "Open",
            ["In Progress"] = "In Progress",
            ["Resolved"] = "Resolved",
            ["Dismissed"] = "Dismissed"
        };

        private static readonly Dictionary<string, string> TransitionStatuses = new Dictionary<string, string>(StringComparer.OrdinalIgnoreCase)
        {
            ["In Progress"] = "In Progress",
            ["Resolved"] = "Resolved",
            ["Dismissed"] = "Dismissed"
        };

        private readonly AppDbContext _context;
        private readonly ILogger<ComplaintService> _logger;

        public ComplaintService(AppDbContext context, ILogger<ComplaintService> logger)
        {
            _context = context;
            _logger = logger;
        }

        public async Task<ComplaintItemDto> FileComplaintAsync(
            int callerUserId,
            string callerRole,
            CreateComplaintDto dto,
            CancellationToken ct = default)
        {
            string filedBy;
            if (callerRole.Equals("Tenant", StringComparison.OrdinalIgnoreCase))
            {
                filedBy = "Tenant";
            }
            else if (callerRole.Equals("Landlord", StringComparison.OrdinalIgnoreCase))
            {
                filedBy = "Landlord";
            }
            else
            {
                throw new ForbiddenException("Only Tenants and Landlords can file complaints.");
            }

            var cleanedDescription = dto.Description?.Trim() ?? string.Empty;
            if (cleanedDescription.Length < 5 || cleanedDescription.Length > 500)
            {
                throw new BadRequestException("Complaint description must be between 5 and 500 characters.");
            }

            var lease = await _context.LeaseContracts
                .AsNoTracking()
                .Where(l => l.LeaseId == dto.LeaseId)
                .Select(l => new
                {
                    l.LeaseId,
                    TenantId = l.Application.TenantId,
                    LandlordId = l.Application.Property.LandlordId
                })
                .FirstOrDefaultAsync(ct);

            if (lease == null)
            {
                throw new NotFoundException("Lease contract not found.");
            }

            bool participates;
            if (filedBy == "Tenant")
            {
                participates = lease.TenantId == callerUserId;
            }
            else
            {
                participates = lease.LandlordId == callerUserId;
            }

            if (!participates)
            {
                throw new ForbiddenException("Access denied. You can only file a complaint on a lease you participate in.");
            }

            var complaint = new Complaint
            {
                LeaseId = lease.LeaseId,
                AdminId = null,
                FiledBy = filedBy,
                Description = cleanedDescription,
                Status = "Open",
                CreatedAt = AppClock.LocalNowSeconds,
                ResolvedAt = null
            };

            _context.Complaints.Add(complaint);
            await _context.SaveChangesAsync(ct);

            _logger.LogInformation(
                "User {UserId} ({Role}) filed Complaint {ComplaintId} on Lease {LeaseId}.",
                callerUserId,
                filedBy,
                complaint.ComplaintId,
                lease.LeaseId);

            return await LoadComplaintByIdAsync(complaint.ComplaintId, ct);
        }

        public async Task<PagedResult<ComplaintItemDto>> GetMyComplaintsAsync(
            int callerUserId,
            string callerRole,
            PaginationParams paging,
            string? direction = null,
            CancellationToken ct = default)
        {
            IQueryable<Complaint> query = _context.Complaints.AsNoTracking();
            string expectedRole;

            if (callerRole.Equals("Tenant", StringComparison.OrdinalIgnoreCase))
            {
                expectedRole = "Tenant";
                query = query.Where(c => c.Lease.Application.TenantId == callerUserId);
            }
            else if (callerRole.Equals("Landlord", StringComparison.OrdinalIgnoreCase))
            {
                expectedRole = "Landlord";
                query = query.Where(c => c.Lease.Application.Property.LandlordId == callerUserId);
            }
            else
            {
                throw new ForbiddenException("Only Tenants and Landlords can view personal complaints.");
            }

            if (!string.IsNullOrWhiteSpace(direction))
            {
                var trimmedDirection = direction.Trim();
                if (trimmedDirection.Equals("FiledByMe", StringComparison.OrdinalIgnoreCase))
                {
                    query = query.Where(c => c.FiledBy == expectedRole);
                }
                else if (trimmedDirection.Equals("FiledAgainstMe", StringComparison.OrdinalIgnoreCase))
                {
                    query = query.Where(c => c.FiledBy != expectedRole);
                }
                else
                {
                    throw new BadRequestException("Direction filter must be 'FiledByMe' or 'FiledAgainstMe'.");
                }
            }

            var totalCount = await query.CountAsync(ct);
            var items = await ProjectComplaints(query)
                .OrderByDescending(c => c.CreatedAt)
                .ThenByDescending(c => c.ComplaintId)
                .Skip(paging.Skip)
                .Take(paging.PageSize)
                .ToListAsync(ct);

            foreach (var item in items)
            {
                if (item.FiledBy.Equals(callerRole, StringComparison.OrdinalIgnoreCase))
                {
                    item.Direction = "FiledByMe";
                }
                else
                {
                    item.Direction = "FiledAgainstMe";
                }
            }

            return PagedResult<ComplaintItemDto>.Create(items, totalCount, paging.PageNumber, paging.PageSize);
        }

        public async Task<List<ComplaintLeaseOptionDto>> GetMyComplaintLeaseOptionsAsync(
            int callerUserId,
            string callerRole,
            CancellationToken ct = default)
        {
            if (callerRole.Equals("Tenant", StringComparison.OrdinalIgnoreCase))
            {
                return await _context.LeaseContracts
                    .AsNoTracking()
                    .Where(l => l.Application.TenantId == callerUserId)
                    .OrderByDescending(l => l.Status == "Active")
                    .ThenByDescending(l => l.StartDate)
                    .Take(100)
                    .Select(l => new ComplaintLeaseOptionDto
                    {
                        LeaseId = l.LeaseId,
                        PropertyId = l.Application.PropertyId,
                        PropertyAddress = l.Application.Property.Address,
                        District = l.Application.Property.District,
                        StartDate = l.StartDate,
                        EndDate = l.EndDate,
                        LeaseStatus = l.Status,
                        CounterpartyName = l.Application.Property.Landlord.User.Fname + " " + l.Application.Property.Landlord.User.Lname,
                        CounterpartyRole = "Landlord"
                    })
                    .ToListAsync(ct);
            }

            if (callerRole.Equals("Landlord", StringComparison.OrdinalIgnoreCase))
            {
                return await _context.LeaseContracts
                    .AsNoTracking()
                    .Where(l => l.Application.Property.LandlordId == callerUserId)
                    .OrderByDescending(l => l.Status == "Active")
                    .ThenByDescending(l => l.StartDate)
                    .Take(100)
                    .Select(l => new ComplaintLeaseOptionDto
                    {
                        LeaseId = l.LeaseId,
                        PropertyId = l.Application.PropertyId,
                        PropertyAddress = l.Application.Property.Address,
                        District = l.Application.Property.District,
                        StartDate = l.StartDate,
                        EndDate = l.EndDate,
                        LeaseStatus = l.Status,
                        CounterpartyName = l.Application.Tenant.User.Fname + " " + l.Application.Tenant.User.Lname,
                        CounterpartyRole = "Tenant"
                    })
                    .ToListAsync(ct);
            }

            throw new ForbiddenException("Only Tenants and Landlords can list leases for complaints.");
        }

        public async Task<PagedResult<ComplaintItemDto>> GetAdminComplaintsAsync(
            string? status = null,
            string? filedBy = null,
            string? district = null,
            string? search = null,
            int? involvedUserId = null,
            int page = 1,
            int pageSize = 20,
            CancellationToken ct = default)
        {
            var safePage = Math.Max(1, page);
            var safePageSize = Math.Clamp(pageSize, 1, PaginationParams.MaxPageSize);

            if (involvedUserId.HasValue && involvedUserId.Value <= 0)
            {
                throw new BadRequestException("Invalid involvedUserId filter.");
            }

            var query = _context.Complaints
                .AsNoTracking()
                .AsQueryable();

            if (involvedUserId.HasValue)
            {
                var targetId = involvedUserId.Value;
                query = query.Where(c =>
                    c.Lease.Application.TenantId == targetId
                    || c.Lease.Application.Property.LandlordId == targetId);
            }

            if (!string.IsNullOrWhiteSpace(status))
            {
                if (!ValidStatuses.TryGetValue(status.Trim(), out var normalizedStatus))
                {
                    throw new BadRequestException("Invalid complaint status filter.");
                }

                query = query.Where(c => c.Status == normalizedStatus);
            }

            if (!string.IsNullOrWhiteSpace(filedBy))
            {
                var trimmedFiledBy = filedBy.Trim();
                if (trimmedFiledBy.Equals("Tenant", StringComparison.OrdinalIgnoreCase))
                {
                    query = query.Where(c => c.FiledBy == "Tenant");
                }
                else if (trimmedFiledBy.Equals("Landlord", StringComparison.OrdinalIgnoreCase))
                {
                    query = query.Where(c => c.FiledBy == "Landlord");
                }
                else
                {
                    throw new BadRequestException("FiledBy filter must be 'Tenant' or 'Landlord'.");
                }
            }

            if (!string.IsNullOrWhiteSpace(district))
            {
                var normalizedDistrict = district.Trim().ToLower();
                query = query.Where(c => c.Lease.Application.Property.District.ToLower().Contains(normalizedDistrict));
            }

            var searchTokens = SearchQueryHelper.Tokenize(search);
            foreach (var rawToken in searchTokens)
            {
                var token = rawToken;
                query = query.Where(c =>
                    c.Description.ToLower().Contains(token)
                    || c.Lease.Application.Property.Address.ToLower().Contains(token)
                    || c.Lease.Application.Property.District.ToLower().Contains(token)
                    || (c.Lease.Application.Tenant.User.Fname + " " + c.Lease.Application.Tenant.User.Lname).ToLower().Contains(token)
                    || c.Lease.Application.Tenant.User.Fname.ToLower().Contains(token)
                    || c.Lease.Application.Tenant.User.Lname.ToLower().Contains(token)
                    || c.Lease.Application.Tenant.User.UserName.ToLower().Contains(token)
                    || c.Lease.Application.Tenant.User.Email.ToLower().Contains(token)
                    || (c.Lease.Application.Property.Landlord.User.Fname + " " + c.Lease.Application.Property.Landlord.User.Lname).ToLower().Contains(token)
                    || c.Lease.Application.Property.Landlord.User.Fname.ToLower().Contains(token)
                    || c.Lease.Application.Property.Landlord.User.Lname.ToLower().Contains(token)
                    || c.Lease.Application.Property.Landlord.User.UserName.ToLower().Contains(token)
                    || c.Lease.Application.Property.Landlord.User.Email.ToLower().Contains(token)
                    || (c.Admin != null && (
                        (c.Admin.User.Fname + " " + c.Admin.User.Lname).ToLower().Contains(token)
                        || c.Admin.User.UserName.ToLower().Contains(token))));
            }

            var totalCount = await query.CountAsync(ct);
            var items = await ProjectComplaints(query)
                .OrderByDescending(c => c.Status == "Open")
                .ThenByDescending(c => c.Status == "In Progress")
                .ThenByDescending(c => c.CreatedAt)
                .ThenByDescending(c => c.ComplaintId)
                .Skip((safePage - 1) * safePageSize)
                .Take(safePageSize)
                .ToListAsync(ct);

            if (involvedUserId.HasValue)
            {
                var targetId = involvedUserId.Value;
                foreach (var item in items)
                {
                    if (item.AgainstUserId == targetId)
                    {
                        item.InvolvementType = "Against";
                    }
                    else if (item.FiledByUserId == targetId)
                    {
                        item.InvolvementType = "FiledBy";
                    }
                }
            }

            return PagedResult<ComplaintItemDto>.Create(items, totalCount, safePage, safePageSize);
        }

        public async Task<ComplaintItemDto> UpdateComplaintStatusAsync(
            int complaintId,
            int adminId,
            UpdateComplaintStatusDto dto,
            CancellationToken ct = default)
        {
            var isAdmin = await _context.Admins
                .AsNoTracking()
                .AnyAsync(a => a.UserId == adminId, ct);

            if (!isAdmin)
            {
                throw new ForbiddenException("Access denied. Only admins can update complaint status.");
            }

            var rawStatus = dto.Status?.Trim() ?? string.Empty;
            if (!TransitionStatuses.TryGetValue(rawStatus, out var targetStatus))
            {
                throw new BadRequestException("Complaint status must be 'In Progress', 'Resolved', or 'Dismissed'.");
            }

            var complaint = await _context.Complaints
                .FirstOrDefaultAsync(c => c.ComplaintId == complaintId, ct);

            if (complaint == null)
            {
                throw new NotFoundException("Complaint not found.");
            }

            if (complaint.Status == "Resolved")
            {
                throw new BadRequestException("Resolved complaints are final and read-only.");
            }

            complaint.AdminId = adminId;
            complaint.Status = targetStatus;

            if (targetStatus == "Resolved" || targetStatus == "Dismissed")
            {
                var now = AppClock.LocalNowSeconds;
                if (now >= complaint.CreatedAt)
                {
                    complaint.ResolvedAt = now;
                }
                else
                {
                    complaint.ResolvedAt = complaint.CreatedAt;
                }
            }
            else
            {
                complaint.ResolvedAt = null;
            }

            await _context.SaveChangesAsync(ct);
            _logger.LogInformation("Admin {AdminId} updated Complaint {ComplaintId} status to {Status}.", adminId, complaintId, targetStatus);

            return await LoadComplaintByIdAsync(complaint.ComplaintId, ct);
        }

        private async Task<ComplaintItemDto> LoadComplaintByIdAsync(int complaintId, CancellationToken ct)
        {
            var complaintQuery = _context.Complaints
                .AsNoTracking()
                .Where(c => c.ComplaintId == complaintId);

            var item = await ProjectComplaints(complaintQuery).FirstOrDefaultAsync(ct);
            if (item == null)
            {
                throw new NotFoundException("Complaint not found.");
            }

            return item;
        }

        private static IQueryable<ComplaintItemDto> ProjectComplaints(IQueryable<Complaint> query)
        {
            return query.Select(c => new ComplaintItemDto
            {
                ComplaintId = c.ComplaintId,
                LeaseId = c.LeaseId,
                PropertyId = c.Lease.Application.PropertyId,
                PropertyAddress = c.Lease.Application.Property.Address,
                District = c.Lease.Application.Property.District,
                LeaseStartDate = c.Lease.StartDate,
                LeaseEndDate = c.Lease.EndDate,
                TenantId = c.Lease.Application.TenantId,
                TenantName = c.Lease.Application.Tenant.User.Fname + " " + c.Lease.Application.Tenant.User.Lname,
                TenantUserName = c.Lease.Application.Tenant.User.UserName,
                LandlordId = c.Lease.Application.Property.LandlordId,
                LandlordName = c.Lease.Application.Property.Landlord.User.Fname + " " + c.Lease.Application.Property.Landlord.User.Lname,
                LandlordUserName = c.Lease.Application.Property.Landlord.User.UserName,
                AdminId = c.AdminId,
                AdminName = c.Admin != null ? c.Admin.User.Fname + " " + c.Admin.User.Lname : null,
                FiledBy = c.FiledBy,
                FiledByUserId = c.FiledBy == "Tenant"
                    ? c.Lease.Application.TenantId
                    : c.Lease.Application.Property.LandlordId,
                FiledByName = c.FiledBy == "Tenant"
                    ? c.Lease.Application.Tenant.User.Fname + " " + c.Lease.Application.Tenant.User.Lname
                    : c.Lease.Application.Property.Landlord.User.Fname + " " + c.Lease.Application.Property.Landlord.User.Lname,
                AgainstUserId = c.FiledBy == "Tenant"
                    ? c.Lease.Application.Property.LandlordId
                    : c.Lease.Application.TenantId,
                AgainstName = c.FiledBy == "Tenant"
                    ? c.Lease.Application.Property.Landlord.User.Fname + " " + c.Lease.Application.Property.Landlord.User.Lname
                    : c.Lease.Application.Tenant.User.Fname + " " + c.Lease.Application.Tenant.User.Lname,
                AgainstRole = c.FiledBy == "Tenant" ? "Landlord" : "Tenant",
                Description = c.Description,
                Status = c.Status,
                CreatedAt = c.CreatedAt,
                ResolvedAt = c.ResolvedAt,
                PenaltyCount = c.Penalties.Count
            });
        }
    }
}

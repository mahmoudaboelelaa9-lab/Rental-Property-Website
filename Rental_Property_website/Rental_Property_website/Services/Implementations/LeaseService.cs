using System.Data;
using Microsoft.Data.SqlClient;
using Microsoft.EntityFrameworkCore;
using Rental_Property_website.Data;
using Rental_Property_website.DTOs.Common;
using Rental_Property_website.DTOs.Leases;
using Rental_Property_website.Exceptions;
using Rental_Property_website.Models;
using Rental_Property_website.Services.Interfaces;

namespace Rental_Property_website.Services.Implementations
{
    public class LeaseService : ILeaseService
    {
        private static readonly HashSet<string> ValidLeaseStatuses = new HashSet<string>(StringComparer.OrdinalIgnoreCase)
        {
            "Active", "Pending Termination", "Expired", "Terminated", "Renewed"
        };

        private static readonly HashSet<string> ValidRelationships = new HashSet<string>(StringComparer.OrdinalIgnoreCase)
        {
            "Spouse", "Child", "Son", "Daughter", "Sibling", "Parent"
        };

        private readonly AppDbContext _context;
        private readonly ILogger<LeaseService> _logger;

        public LeaseService(AppDbContext context, ILogger<LeaseService> logger)
        {
            _context = context;
            _logger = logger;
        }

        private static bool IsOngoingStatus(string status)
        {
            return status == "Active" || status == "Pending Termination";
        }

        internal static int? ComputeAge(DateOnly? dob)
        {
            if (!dob.HasValue)
            {
                return null;
            }

            var today = AppClock.LocalToday;
            var age = today.Year - dob.Value.Year;
            if (dob.Value > today.AddYears(-age))
            {
                age--;
            }

            return Math.Max(0, age);
        }

        private static string? NormalizeStatusFilter(string? status)
        {
            if (string.IsNullOrWhiteSpace(status))
            {
                return null;
            }

            var trimmed = status.Trim();
            var normalized = ValidLeaseStatuses
                .FirstOrDefault(s => s.Equals(trimmed, StringComparison.OrdinalIgnoreCase));

            if (normalized == null)
            {
                throw new BadRequestException("Invalid lease status. Allowed: Active, Pending Termination, Expired, Terminated, Renewed.");
            }

            return normalized;
        }

        private async Task<LeaseDetailDto> LoadLeaseDetailOrThrowAsync(int leaseId, CancellationToken ct)
        {
            var lease = await _context.LeaseContracts
                .AsNoTracking()
                .Where(l => l.LeaseId == leaseId)
                .Select(l => new LeaseDetailDto
                {
                    LeaseId = l.LeaseId,
                    ApplicationId = l.ApplicationId,
                    StartDate = l.StartDate,
                    EndDate = l.EndDate,
                    SecurityDeposit = l.SecurityDeposit,
                    TermsAndConditions = l.TermsAndConditions,
                    Status = l.Status,
                    MonthlyRent = l.Application.MonthlyRent,
                    TenantId = l.Application.TenantId,
                    TenantName = l.Application.Tenant.User.Fname + " " + l.Application.Tenant.User.Lname,
                    Property = new LeasePropertyDto
                    {
                        PropertyId = l.Application.Property.PropertyId,
                        LandlordId = l.Application.Property.LandlordId,
                        LandlordName = l.Application.Property.Landlord.User.Fname + " " + l.Application.Property.Landlord.User.Lname,
                        Address = l.Application.Property.Address,
                        District = l.Application.Property.District,
                        Status = l.Application.Property.Status,
                        MaxOccupants = l.Application.Property.MaxOccupants
                    },
                    Occupants = l.LeaseOccupants
                        .OrderBy(o => o.OccupantNo)
                        .Select(o => new LeaseOccupantDto
                        {
                            OccupantNo = o.OccupantNo,
                            Fname = o.Fname,
                            Lname = o.Lname,
                            FullName = o.Fname + " " + o.Lname,
                            Relationship = o.Relationship,
                            DateOfBirth = o.DateOfBirth
                        })
                        .ToList()
                })
                .FirstOrDefaultAsync(ct);

            if (lease == null)
            {
                throw new NotFoundException("Lease contract not found.");
            }

            foreach (var occ in lease.Occupants)
            {
                occ.Age = ComputeAge(occ.DateOfBirth);
            }

            return lease;
        }

        public async Task<PagedResult<LeaseSummaryDto>> GetAllForAdminAsync(
            string? status,
            string? district,
            string? q,
            PaginationParams paging,
            CancellationToken ct = default)
        {
            await LeaseLifecycleHelper.SyncExpiredLeasesAsync(_context, ct);

            var normalizedStatus = NormalizeStatusFilter(status);

            var query = _context.LeaseContracts
                .AsNoTracking()
                .AsQueryable();

            if (normalizedStatus != null)
            {
                query = query.Where(l => l.Status == normalizedStatus);
            }

            if (!string.IsNullOrWhiteSpace(district))
            {
                var normalizedDistrict = district.Trim().ToLower();
                query = query.Where(l => l.Application.Property.District.ToLower().Contains(normalizedDistrict));
            }

            var tokens = SearchQueryHelper.Tokenize(q);
            foreach (var rawToken in tokens)
            {
                var token = rawToken;
                query = query.Where(l =>
                    l.Application.Property.Address.ToLower().Contains(token)
                    || l.Application.Property.District.ToLower().Contains(token)
                    || (l.Application.Tenant.User.Fname + " " + l.Application.Tenant.User.Lname).ToLower().Contains(token)
                    || l.Application.Tenant.User.UserName.ToLower().Contains(token)
                    || (l.Application.Property.Landlord.User.Fname + " " + l.Application.Property.Landlord.User.Lname).ToLower().Contains(token)
                    || l.Application.Property.Landlord.User.UserName.ToLower().Contains(token));
            }

            var totalCount = await query.CountAsync(ct);
            var items = await query
                .OrderByDescending(l => l.LeaseId)
                .Skip(paging.Skip)
                .Take(paging.PageSize)
                .Select(l => new LeaseSummaryDto
                {
                    LeaseId = l.LeaseId,
                    ApplicationId = l.ApplicationId,
                    StartDate = l.StartDate,
                    EndDate = l.EndDate,
                    SecurityDeposit = l.SecurityDeposit,
                    TermsAndConditions = l.TermsAndConditions,
                    Status = l.Status,
                    MonthlyRent = l.Application.MonthlyRent,
                    TenantName = l.Application.Tenant.User.Fname + " " + l.Application.Tenant.User.Lname,
                    LandlordName = l.Application.Property.Landlord.User.Fname + " " + l.Application.Property.Landlord.User.Lname,
                    PropertyAddress = l.Application.Property.Address,
                    PropertyDistrict = l.Application.Property.District,
                    OccupantsCount = l.LeaseOccupants.Count
                })
                .ToListAsync(ct);

            return PagedResult<LeaseSummaryDto>.Create(items, totalCount, paging.PageNumber, paging.PageSize);
        }

        public async Task<PagedResult<LeaseSummaryDto>> GetMyLeasesAsync(
            int userId,
            string? status,
            PaginationParams paging,
            CancellationToken ct = default)
        {
            await LeaseLifecycleHelper.SyncExpiredLeasesAsync(_context, ct);

            var normalizedStatus = NormalizeStatusFilter(status);

            var query = _context.LeaseContracts
                .AsNoTracking()
                .Where(l => l.Application.TenantId == userId || l.Application.Property.LandlordId == userId);

            if (normalizedStatus != null)
            {
                query = query.Where(l => l.Status == normalizedStatus);
            }

            var totalCount = await query.CountAsync(ct);
            var items = await query
                .OrderByDescending(l => l.LeaseId)
                .Skip(paging.Skip)
                .Take(paging.PageSize)
                .Select(l => new LeaseSummaryDto
                {
                    LeaseId = l.LeaseId,
                    ApplicationId = l.ApplicationId,
                    StartDate = l.StartDate,
                    EndDate = l.EndDate,
                    SecurityDeposit = l.SecurityDeposit,
                    TermsAndConditions = l.TermsAndConditions,
                    Status = l.Status,
                    MonthlyRent = l.Application.MonthlyRent,
                    TenantName = l.Application.Tenant.User.Fname + " " + l.Application.Tenant.User.Lname,
                    LandlordName = l.Application.Property.Landlord.User.Fname + " " + l.Application.Property.Landlord.User.Lname,
                    PropertyAddress = l.Application.Property.Address,
                    PropertyDistrict = l.Application.Property.District,
                    OccupantsCount = l.LeaseOccupants.Count
                })
                .ToListAsync(ct);

            return PagedResult<LeaseSummaryDto>.Create(items, totalCount, paging.PageNumber, paging.PageSize);
        }

        public async Task<LeaseDetailDto> GetByIdAsync(
            int currentUserId,
            string currentRole,
            int leaseId,
            CancellationToken ct = default)
        {
            await LeaseLifecycleHelper.SyncExpiredLeasesAsync(_context, ct);

            var lease = await LoadLeaseDetailOrThrowAsync(leaseId, ct);

            var isParty = lease.TenantId == currentUserId || lease.Property.LandlordId == currentUserId;
            var isAdmin = string.Equals(currentRole, "Admin", StringComparison.OrdinalIgnoreCase);

            if (!isParty && !isAdmin)
            {
                throw new ForbiddenException("Access denied. You can only view your own lease contracts.");
            }

            return lease;
        }

        public async Task<UpdateLeaseResponseDto> UpdateByAdminAsync(
            int adminId,
            int leaseId,
            UpdateLeaseDto dto,
            CancellationToken ct = default)
        {
            var isAdmin = await _context.Admins
                .AnyAsync(a => a.UserId == adminId, ct);

            if (!isAdmin)
            {
                throw new ForbiddenException("Access denied. Only admins can update lease contract details.");
            }

            await LeaseLifecycleHelper.SyncExpiredLeasesAsync(_context, ct);

            var lease = await _context.LeaseContracts
                .FirstOrDefaultAsync(l => l.LeaseId == leaseId, ct);

            if (lease == null)
            {
                throw new NotFoundException("Lease contract not found.");
            }

            if (!IsOngoingStatus(lease.Status))
            {
                throw new BadRequestException($"Only active or pending-termination leases can be updated (Current status: {lease.Status}).");
            }

            var newStartDate = dto.StartDate ?? lease.StartDate;
            if (!dto.EndDate.HasValue || dto.EndDate.Value <= newStartDate)
            {
                throw new BadRequestException("End date must be after start date.");
            }

            var today = AppClock.LocalToday;
            if (dto.EndDate.Value < today)
            {
                throw new BadRequestException("End date cannot be in the past for an ongoing lease. Use Terminate Lease to end it early.");
            }

            if (dto.SecurityDeposit < 0m || dto.SecurityDeposit > 1000000m)
            {
                throw new BadRequestException("Security deposit must be between 0 and 1,000,000 EGP.");
            }

            string? cleanedTerms = null;
            if (!string.IsNullOrWhiteSpace(dto.TermsAndConditions))
            {
                cleanedTerms = dto.TermsAndConditions.Trim();
            }

            if (cleanedTerms != null && cleanedTerms.Length > 1000)
            {
                throw new BadRequestException("Terms and conditions cannot exceed 1000 characters.");
            }

            lease.StartDate = newStartDate;
            lease.EndDate = dto.EndDate.Value;
            lease.SecurityDeposit = dto.SecurityDeposit;
            lease.TermsAndConditions = cleanedTerms;

            await _context.SaveChangesAsync(ct);
            _logger.LogInformation("Admin {AdminId} updated Lease {LeaseId}.", adminId, leaseId);

            return new UpdateLeaseResponseDto
            {
                Message = "Lease contract updated successfully.",
                LeaseId = lease.LeaseId,
                StartDate = lease.StartDate,
                EndDate = lease.EndDate,
                SecurityDeposit = lease.SecurityDeposit,
                TermsAndConditions = lease.TermsAndConditions,
                Status = lease.Status
            };
        }

        public async Task<List<LeaseOccupantDto>> GetOccupantsAsync(
            int currentUserId,
            string currentRole,
            int leaseId,
            CancellationToken ct = default)
        {
            await LeaseLifecycleHelper.SyncExpiredLeasesAsync(_context, ct);

            var leaseInfo = await _context.LeaseContracts
                .AsNoTracking()
                .Where(l => l.LeaseId == leaseId)
                .Select(l => new
                {
                    l.LeaseId,
                    TenantId = l.Application.TenantId,
                    LandlordId = l.Application.Property.LandlordId
                })
                .FirstOrDefaultAsync(ct);

            if (leaseInfo == null)
            {
                throw new NotFoundException("Lease contract not found.");
            }

            var isParty = leaseInfo.TenantId == currentUserId || leaseInfo.LandlordId == currentUserId;
            var isAdmin = string.Equals(currentRole, "Admin", StringComparison.OrdinalIgnoreCase);

            if (!isParty && !isAdmin)
            {
                throw new ForbiddenException("Access denied. You can only view occupants for your own lease contracts.");
            }

            var occupants = await _context.LeaseOccupants
                .AsNoTracking()
                .Where(o => o.LeaseId == leaseId)
                .OrderBy(o => o.OccupantNo)
                .Select(o => new LeaseOccupantDto
                {
                    OccupantNo = o.OccupantNo,
                    Fname = o.Fname,
                    Lname = o.Lname,
                    FullName = o.Fname + " " + o.Lname,
                    Relationship = o.Relationship,
                    DateOfBirth = o.DateOfBirth
                })
                .ToListAsync(ct);

            foreach (var occ in occupants)
            {
                occ.Age = ComputeAge(occ.DateOfBirth);
            }

            return occupants;
        }

        private async Task<LeaseContract> AuthorizeOccupantMutationAsync(
            int currentUserId,
            string currentRole,
            int leaseId,
            CancellationToken ct)
        {
            var lease = await _context.LeaseContracts
                .Include(l => l.Application)
                    .ThenInclude(a => a.Property)
                .FirstOrDefaultAsync(l => l.LeaseId == leaseId, ct);

            if (lease == null)
            {
                throw new NotFoundException("Lease contract not found.");
            }

            var isAdmin = string.Equals(currentRole, "Admin", StringComparison.OrdinalIgnoreCase)
                && await _context.Admins.AnyAsync(a => a.UserId == currentUserId, ct);

            var isLandlordOwner = lease.Application.Property.LandlordId == currentUserId
                && await _context.Landlords.AnyAsync(l => l.UserId == currentUserId, ct);

            var isTenantOwner = lease.Application.TenantId == currentUserId
                && await _context.Tenants.AnyAsync(t => t.UserId == currentUserId, ct);

            if (!isTenantOwner && !isLandlordOwner && !isAdmin)
            {
                throw new ForbiddenException("Access denied. Only the lease tenant, property landlord, or an admin can manage occupants on this lease.");
            }

            if (!IsOngoingStatus(lease.Status))
            {
                throw new BadRequestException("Cannot manage occupants on an inactive lease contract.");
            }

            return lease;
        }

        private static string? NormalizeAndValidateOccupantDto(AddOccupantDto dto)
        {
            if (string.IsNullOrWhiteSpace(dto.Fname) || string.IsNullOrWhiteSpace(dto.Lname))
            {
                throw new BadRequestException("First name and last name are required.");
            }

            if (dto.Fname.Trim().Length > 50 || dto.Lname.Trim().Length > 50)
            {
                throw new BadRequestException("First name and last name cannot exceed 50 characters.");
            }

            string? normalizedRelationship = null;
            if (!string.IsNullOrWhiteSpace(dto.Relationship))
            {
                var trimmedRel = dto.Relationship.Trim();
                normalizedRelationship = ValidRelationships
                    .FirstOrDefault(r => r.Equals(trimmedRel, StringComparison.OrdinalIgnoreCase));

                if (normalizedRelationship == null)
                {
                    throw new BadRequestException("Invalid relationship. Allowed values: Spouse, Child, Son, Daughter, Sibling, Parent.");
                }
            }

            if (dto.DateOfBirth.HasValue && dto.DateOfBirth.Value > AppClock.LocalToday)
            {
                throw new BadRequestException("Date of birth cannot be in the future.");
            }

            return normalizedRelationship;
        }

        public async Task<LeaseOccupantDto> AddOccupantAsync(
            int currentUserId,
            string currentRole,
            int leaseId,
            AddOccupantDto dto,
            CancellationToken ct = default)
        {
            var normalizedRelationship = NormalizeAndValidateOccupantDto(dto);

            await LeaseLifecycleHelper.SyncExpiredLeasesAsync(_context, ct);

            await using var tx = await _context.Database.BeginTransactionAsync(ct);

            await _context.Database.ExecuteSqlRawAsync(
                "SELECT [Lease_ID] FROM [dbo].[Lease_Contract] WITH (UPDLOCK, HOLDLOCK) WHERE [Lease_ID] = @LeaseId",
                new object[] { new SqlParameter("@LeaseId", SqlDbType.Int) { Value = leaseId } },
                ct);

            var lease = await AuthorizeOccupantMutationAsync(currentUserId, currentRole, leaseId, ct);

            var maxOccupants = lease.Application.Property.MaxOccupants;
            var currentOccupants = await _context.LeaseOccupants
                .AsNoTracking()
                .Where(o => o.LeaseId == leaseId)
                .Select(o => o.OccupantNo)
                .ToListAsync(ct);

            // 1 primary tenant + existing co-occupants must stay within Max_Occupants
            var totalWithNew = 1 + currentOccupants.Count + 1;
            if (maxOccupants.HasValue && totalWithNew > maxOccupants.Value)
            {
                throw new BadRequestException(
                    $"Maximum number of occupants ({maxOccupants.Value}, including the primary tenant) for this property has been reached.");
            }

            var nextOccupantNo = 1;
            if (currentOccupants.Count > 0)
            {
                nextOccupantNo = currentOccupants.Max() + 1;
            }

            var occupant = new LeaseOccupant
            {
                LeaseId = leaseId,
                OccupantNo = nextOccupantNo,
                Fname = dto.Fname.Trim(),
                Lname = dto.Lname.Trim(),
                Relationship = normalizedRelationship,
                DateOfBirth = dto.DateOfBirth
            };

            _context.LeaseOccupants.Add(occupant);
            await _context.SaveChangesAsync(ct);
            await tx.CommitAsync(ct);

            return new LeaseOccupantDto
            {
                OccupantNo = occupant.OccupantNo,
                Fname = occupant.Fname,
                Lname = occupant.Lname,
                FullName = $"{occupant.Fname} {occupant.Lname}",
                Relationship = occupant.Relationship,
                DateOfBirth = occupant.DateOfBirth,
                Age = ComputeAge(occupant.DateOfBirth)
            };
        }

        public async Task<LeaseOccupantDto> UpdateOccupantAsync(
            int currentUserId,
            string currentRole,
            int leaseId,
            int occupantNo,
            AddOccupantDto dto,
            CancellationToken ct = default)
        {
            var normalizedRelationship = NormalizeAndValidateOccupantDto(dto);

            await LeaseLifecycleHelper.SyncExpiredLeasesAsync(_context, ct);
            await AuthorizeOccupantMutationAsync(currentUserId, currentRole, leaseId, ct);

            var occupant = await _context.LeaseOccupants
                .FirstOrDefaultAsync(o => o.LeaseId == leaseId && o.OccupantNo == occupantNo, ct);

            if (occupant == null)
            {
                throw new NotFoundException("Occupant not found.");
            }

            occupant.Fname = dto.Fname.Trim();
            occupant.Lname = dto.Lname.Trim();
            occupant.Relationship = normalizedRelationship;
            occupant.DateOfBirth = dto.DateOfBirth;

            await _context.SaveChangesAsync(ct);

            return new LeaseOccupantDto
            {
                OccupantNo = occupant.OccupantNo,
                Fname = occupant.Fname,
                Lname = occupant.Lname,
                FullName = $"{occupant.Fname} {occupant.Lname}",
                Relationship = occupant.Relationship,
                DateOfBirth = occupant.DateOfBirth,
                Age = ComputeAge(occupant.DateOfBirth)
            };
        }

        public async Task RemoveOccupantAsync(
            int currentUserId,
            string currentRole,
            int leaseId,
            int occupantNo,
            CancellationToken ct = default)
        {
            await LeaseLifecycleHelper.SyncExpiredLeasesAsync(_context, ct);
            await AuthorizeOccupantMutationAsync(currentUserId, currentRole, leaseId, ct);

            var occupant = await _context.LeaseOccupants
                .FirstOrDefaultAsync(o => o.LeaseId == leaseId && o.OccupantNo == occupantNo, ct);

            if (occupant == null)
            {
                throw new NotFoundException("Occupant not found.");
            }

            _context.LeaseOccupants.Remove(occupant);
            await _context.SaveChangesAsync(ct);
        }

        public async Task<LeaseDetailDto> RequestTerminationAsync(
            int currentUserId,
            string currentRole,
            int leaseId,
            CancellationToken ct = default)
        {
            var isTenant = string.Equals(currentRole, "Tenant", StringComparison.OrdinalIgnoreCase);
            var isLandlord = string.Equals(currentRole, "Landlord", StringComparison.OrdinalIgnoreCase);

            if (!isTenant && !isLandlord)
            {
                throw new ForbiddenException("Access denied. Only tenants and landlords can request lease termination.");
            }

            if (isTenant)
            {
                var tenantExists = await _context.Tenants
                    .AsNoTracking()
                    .AnyAsync(t => t.UserId == currentUserId, ct);

                if (!tenantExists)
                {
                    throw new ForbiddenException("Access denied. Only tenants and landlords can request lease termination.");
                }
            }

            if (isLandlord)
            {
                var landlordExists = await _context.Landlords
                    .AsNoTracking()
                    .AnyAsync(l => l.UserId == currentUserId, ct);

                if (!landlordExists)
                {
                    throw new ForbiddenException("Access denied. Only tenants and landlords can request lease termination.");
                }
            }

            await LeaseLifecycleHelper.SyncExpiredLeasesAsync(_context, ct);

            await using var tx = await _context.Database.BeginTransactionAsync(ct);

            await _context.Database.ExecuteSqlRawAsync(
                "SELECT [Lease_ID] FROM [dbo].[Lease_Contract] WITH (UPDLOCK, HOLDLOCK) WHERE [Lease_ID] = @LeaseId",
                new object[] { new SqlParameter("@LeaseId", SqlDbType.Int) { Value = leaseId } },
                ct);

            var lease = await _context.LeaseContracts
                .Include(l => l.Application)
                    .ThenInclude(a => a.Property)
                .FirstOrDefaultAsync(l => l.LeaseId == leaseId, ct);

            if (lease == null)
            {
                throw new NotFoundException("Lease contract not found.");
            }

            if (isTenant && lease.Application.TenantId != currentUserId)
            {
                throw new ForbiddenException("Access denied. You can only request termination for your own lease contracts.");
            }

            if (isLandlord && lease.Application.Property.LandlordId != currentUserId)
            {
                throw new ForbiddenException("Access denied. You can only request termination for leases on your own properties.");
            }

            if (lease.Status == "Pending Termination")
            {
                throw new BadRequestException("A termination request is already pending Admin approval for this lease.");
            }

            if (lease.Status != "Active")
            {
                throw new BadRequestException($"Only active leases can request termination (Current status: {lease.Status}).");
            }

            lease.Status = "Pending Termination";
            await _context.SaveChangesAsync(ct);
            await tx.CommitAsync(ct);

            _logger.LogInformation("{Role} {UserId} requested termination for Lease {LeaseId}.", currentRole, currentUserId, leaseId);
            return await LoadLeaseDetailOrThrowAsync(leaseId, ct);
        }

        public async Task<LeaseDetailDto> CancelTerminationRequestAsync(
            int currentUserId,
            string currentRole,
            int leaseId,
            CancellationToken ct = default)
        {
            var isTenant = string.Equals(currentRole, "Tenant", StringComparison.OrdinalIgnoreCase);
            var isLandlord = string.Equals(currentRole, "Landlord", StringComparison.OrdinalIgnoreCase);

            if (!isTenant && !isLandlord)
            {
                throw new ForbiddenException("Access denied. Only tenants and landlords can cancel a termination request.");
            }

            if (isTenant)
            {
                var tenantExists = await _context.Tenants
                    .AsNoTracking()
                    .AnyAsync(t => t.UserId == currentUserId, ct);

                if (!tenantExists)
                {
                    throw new ForbiddenException("Access denied. Only tenants and landlords can cancel a termination request.");
                }
            }

            if (isLandlord)
            {
                var landlordExists = await _context.Landlords
                    .AsNoTracking()
                    .AnyAsync(l => l.UserId == currentUserId, ct);

                if (!landlordExists)
                {
                    throw new ForbiddenException("Access denied. Only tenants and landlords can cancel a termination request.");
                }
            }

            await LeaseLifecycleHelper.SyncExpiredLeasesAsync(_context, ct);

            await using var tx = await _context.Database.BeginTransactionAsync(ct);

            await _context.Database.ExecuteSqlRawAsync(
                "SELECT [Lease_ID] FROM [dbo].[Lease_Contract] WITH (UPDLOCK, HOLDLOCK) WHERE [Lease_ID] = @LeaseId",
                new object[] { new SqlParameter("@LeaseId", SqlDbType.Int) { Value = leaseId } },
                ct);

            var lease = await _context.LeaseContracts
                .Include(l => l.Application)
                    .ThenInclude(a => a.Property)
                .FirstOrDefaultAsync(l => l.LeaseId == leaseId, ct);

            if (lease == null)
            {
                throw new NotFoundException("Lease contract not found.");
            }

            if (isTenant && lease.Application.TenantId != currentUserId)
            {
                throw new ForbiddenException("Access denied. You can only manage termination requests for your own lease contracts.");
            }

            if (isLandlord && lease.Application.Property.LandlordId != currentUserId)
            {
                throw new ForbiddenException("Access denied. You can only manage termination requests for your own properties.");
            }

            if (lease.Status != "Pending Termination")
            {
                throw new BadRequestException($"Only leases with status 'Pending Termination' can cancel a termination request (Current status: {lease.Status}).");
            }

            lease.Status = "Active";
            await _context.SaveChangesAsync(ct);
            await tx.CommitAsync(ct);

            _logger.LogInformation("{Role} {UserId} cancelled termination request for Lease {LeaseId}.", currentRole, currentUserId, leaseId);
            return await LoadLeaseDetailOrThrowAsync(leaseId, ct);
        }

        public async Task<LeaseDetailDto> ApproveTerminationAsync(int adminId, int leaseId, CancellationToken ct = default)
        {
            var isAdmin = await _context.Admins
                .AnyAsync(a => a.UserId == adminId, ct);

            if (!isAdmin)
            {
                throw new ForbiddenException("Access denied. Only admins can approve lease termination requests.");
            }

            await LeaseLifecycleHelper.SyncExpiredLeasesAsync(_context, ct);

            await using var tx = await _context.Database.BeginTransactionAsync(ct);

            var lease = await _context.LeaseContracts
                .Include(l => l.Application)
                    .ThenInclude(a => a.Property)
                .FirstOrDefaultAsync(l => l.LeaseId == leaseId, ct);

            if (lease == null)
            {
                throw new NotFoundException("Lease contract not found.");
            }

            if (lease.Status != "Pending Termination")
            {
                throw new BadRequestException($"Only leases with status 'Pending Termination' can be approved for termination (Current status: {lease.Status}).");
            }

            await TerminateAndReleasePropertyAsync(lease, ct);
            await _context.SaveChangesAsync(ct);
            await tx.CommitAsync(ct);

            _logger.LogInformation("Admin {AdminId} approved termination of Lease {LeaseId}.", adminId, leaseId);
            return await LoadLeaseDetailOrThrowAsync(leaseId, ct);
        }

        public async Task<LeaseDetailDto> RejectTerminationAsync(int adminId, int leaseId, CancellationToken ct = default)
        {
            var isAdmin = await _context.Admins
                .AnyAsync(a => a.UserId == adminId, ct);

            if (!isAdmin)
            {
                throw new ForbiddenException("Access denied. Only admins can reject lease termination requests.");
            }

            await LeaseLifecycleHelper.SyncExpiredLeasesAsync(_context, ct);

            var lease = await _context.LeaseContracts
                .Include(l => l.Application)
                    .ThenInclude(a => a.Property)
                .FirstOrDefaultAsync(l => l.LeaseId == leaseId, ct);

            if (lease == null)
            {
                throw new NotFoundException("Lease contract not found.");
            }

            if (lease.Status != "Pending Termination")
            {
                throw new BadRequestException($"Only leases with status 'Pending Termination' can be rejected (Current status: {lease.Status}).");
            }

            lease.Status = "Active";
            await _context.SaveChangesAsync(ct);

            return await LoadLeaseDetailOrThrowAsync(leaseId, ct);
        }

        public async Task<LeaseDetailDto> TerminateByAdminAsync(int adminId, int leaseId, CancellationToken ct = default)
        {
            var isAdmin = await _context.Admins
                .AnyAsync(a => a.UserId == adminId, ct);

            if (!isAdmin)
            {
                throw new ForbiddenException("Access denied. Only admins can directly terminate a lease.");
            }

            await LeaseLifecycleHelper.SyncExpiredLeasesAsync(_context, ct);

            await using var tx = await _context.Database.BeginTransactionAsync(ct);

            var lease = await _context.LeaseContracts
                .Include(l => l.Application)
                    .ThenInclude(a => a.Property)
                .FirstOrDefaultAsync(l => l.LeaseId == leaseId, ct);

            if (lease == null)
            {
                throw new NotFoundException("Lease contract not found.");
            }

            if (!IsOngoingStatus(lease.Status))
            {
                throw new BadRequestException($"Only active or pending-termination leases can be terminated (Current status: {lease.Status}).");
            }

            await TerminateAndReleasePropertyAsync(lease, ct);
            await _context.SaveChangesAsync(ct);
            await tx.CommitAsync(ct);

            _logger.LogInformation("Admin {AdminId} directly terminated Lease {LeaseId}.", adminId, leaseId);
            return await LoadLeaseDetailOrThrowAsync(leaseId, ct);
        }

        private async Task TerminateAndReleasePropertyAsync(LeaseContract lease, CancellationToken ct)
        {
            lease.Status = "Terminated";

            var property = lease.Application.Property;
            var hasOtherOngoingLease = await _context.LeaseContracts.AnyAsync(l =>
                l.LeaseId != lease.LeaseId
                && l.Application.PropertyId == property.PropertyId
                && (l.Status == "Active" || l.Status == "Pending Termination"), ct);

            if (property.Status == "Rented" && !hasOtherOngoingLease)
            {
                property.Status = "Available";
            }
        }
    }
}

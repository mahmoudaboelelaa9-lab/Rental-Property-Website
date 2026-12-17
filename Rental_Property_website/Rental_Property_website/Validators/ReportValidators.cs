using FluentValidation;
using Rental_Property_website.DTOs.Common;
using Rental_Property_website.DTOs.Reports;

namespace Rental_Property_website.Validators;

internal static class ReportValidationHelpers
{
    private static readonly HashSet<string> AllowedFormats = new(StringComparer.OrdinalIgnoreCase)
    {
        "json", "csv"
    };

    private static readonly HashSet<string> AllowedSortDirs = new(StringComparer.OrdinalIgnoreCase)
    {
        "asc", "desc"
    };

    public static bool IsValidFormat(string? format) =>
        string.IsNullOrWhiteSpace(format) || AllowedFormats.Contains(format.Trim());

    public static bool IsValidSortDir(string? sortDir) =>
        string.IsNullOrWhiteSpace(sortDir) || AllowedSortDirs.Contains(sortDir.Trim());
}

public sealed class ReportDateRangeQueryValidator : AbstractValidator<ReportDateRangeQuery>
{
    public ReportDateRangeQueryValidator()
    {
        RuleFor(x => x)
            .Must(x => !x.From.HasValue || !x.To.HasValue || x.From.Value <= x.To.Value)
            .WithMessage("Start date ('from') cannot be after end date ('to').");

        RuleFor(x => x.Format)
            .Must(ReportValidationHelpers.IsValidFormat)
            .WithMessage("Format must be 'json' or 'csv'.");
    }
}

public sealed class DistrictInvoicesReportQueryValidator : AbstractValidator<DistrictInvoicesReportQuery>
{
    public DistrictInvoicesReportQueryValidator()
    {
        Include(new PaginationParamsValidator());

        RuleFor(x => x)
            .Must(x => !x.From.HasValue || !x.To.HasValue || x.From.Value <= x.To.Value)
            .WithMessage("Start date ('from') cannot be after end date ('to').");

        RuleFor(x => x.SortDir)
            .Must(ReportValidationHelpers.IsValidSortDir)
            .WithMessage("Sort direction must be 'asc' or 'desc'.");

        RuleFor(x => x.Format)
            .Must(ReportValidationHelpers.IsValidFormat)
            .WithMessage("Format must be 'json' or 'csv'.");
    }
}

public sealed class LandlordPropertyStatementQueryValidator : AbstractValidator<LandlordPropertyStatementQuery>
{
    public LandlordPropertyStatementQueryValidator()
    {
        Include(new PaginationParamsValidator());

        RuleFor(x => x.PropertyId)
            .GreaterThan(0)
            .When(x => x.PropertyId.HasValue)
            .WithMessage("Property ID must be positive.");

        RuleFor(x => x)
            .Must(x => !x.From.HasValue || !x.To.HasValue || x.From.Value <= x.To.Value)
            .WithMessage("Start date ('from') cannot be after end date ('to').");

        RuleFor(x => x.SortDir)
            .Must(ReportValidationHelpers.IsValidSortDir)
            .WithMessage("Sort direction must be 'asc' or 'desc'.");

        RuleFor(x => x.Format)
            .Must(ReportValidationHelpers.IsValidFormat)
            .WithMessage("Format must be 'json' or 'csv'.");
    }
}

public sealed class MaintenanceAuditReportQueryValidator : AbstractValidator<MaintenanceAuditReportQuery>
{
    public MaintenanceAuditReportQueryValidator()
    {
        Include(new PaginationParamsValidator());

        RuleFor(x => x.PropertyId)
            .GreaterThan(0)
            .When(x => x.PropertyId.HasValue)
            .WithMessage("Property ID must be positive.");

        RuleFor(x => x)
            .Must(x => !x.From.HasValue || !x.To.HasValue || x.From.Value <= x.To.Value)
            .WithMessage("Start date ('from') cannot be after end date ('to').");

        RuleFor(x => x.SortDir)
            .Must(ReportValidationHelpers.IsValidSortDir)
            .WithMessage("Sort direction must be 'asc' or 'desc'.");

        RuleFor(x => x.Format)
            .Must(ReportValidationHelpers.IsValidFormat)
            .WithMessage("Format must be 'json' or 'csv'.");
    }
}

public sealed class GovernanceLedgerReportQueryValidator : AbstractValidator<GovernanceLedgerReportQuery>
{
    private static readonly HashSet<string> AllowedRoles = new(StringComparer.OrdinalIgnoreCase)
    {
        "Tenant", "Landlord"
    };

    private static readonly HashSet<string> AllowedTypes = new(StringComparer.OrdinalIgnoreCase)
    {
        "Addition", "Deduction", "Ban"
    };

    private static readonly HashSet<string> AllowedSources = new(StringComparer.OrdinalIgnoreCase)
    {
        "Direct", "Complaint"
    };

    public GovernanceLedgerReportQueryValidator()
    {
        Include(new PaginationParamsValidator());

        RuleFor(x => x.RecipientRole)
            .Must(r => string.IsNullOrWhiteSpace(r) || AllowedRoles.Contains(r.Trim()))
            .WithMessage("RecipientRole must be 'Tenant' or 'Landlord'.");

        RuleFor(x => x.PenaltyType)
            .Must(t => string.IsNullOrWhiteSpace(t) || AllowedTypes.Contains(t.Trim()))
            .WithMessage("PenaltyType must be 'Addition', 'Deduction', or 'Ban'.");

        RuleFor(x => x.Source)
            .Must(s => string.IsNullOrWhiteSpace(s) || AllowedSources.Contains(s.Trim()))
            .WithMessage("Source must be 'Direct' or 'Complaint'.");

        RuleFor(x => x)
            .Must(x => !x.From.HasValue || !x.To.HasValue || x.From.Value <= x.To.Value)
            .WithMessage("Start date ('from') cannot be after end date ('to').");

        RuleFor(x => x.SortDir)
            .Must(ReportValidationHelpers.IsValidSortDir)
            .WithMessage("Sort direction must be 'asc' or 'desc'.");

        RuleFor(x => x.Format)
            .Must(ReportValidationHelpers.IsValidFormat)
            .WithMessage("Format must be 'json' or 'csv'.");
    }
}

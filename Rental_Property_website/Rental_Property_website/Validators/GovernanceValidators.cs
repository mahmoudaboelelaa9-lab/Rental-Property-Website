using FluentValidation;
using Rental_Property_website.DTOs.Governance;
using Rental_Property_website.Services;

namespace Rental_Property_website.Validators;

public sealed class CreateComplaintDtoValidator : AbstractValidator<CreateComplaintDto>
{
    public CreateComplaintDtoValidator()
    {
        RuleFor(x => x.LeaseId)
            .GreaterThan(0).WithMessage("Please select a valid lease.");

        RuleFor(x => x.Description)
            .NotEmpty().WithMessage("Complaint description is required.")
            .Must(d => !string.IsNullOrWhiteSpace(d) && d.Trim().Length >= 5)
            .WithMessage("Complaint description must be at least 5 characters.")
            .MaximumLength(500);
    }
}

public sealed class UpdateComplaintStatusDtoValidator : AbstractValidator<UpdateComplaintStatusDto>
{
    private static readonly HashSet<string> ValidStatuses = new(StringComparer.OrdinalIgnoreCase)
    {
        "In Progress", "Resolved", "Dismissed"
    };

    public UpdateComplaintStatusDtoValidator()
    {
        RuleFor(x => x.Status)
            .NotEmpty().WithMessage("Complaint status is required.")
            .Must(s => !string.IsNullOrWhiteSpace(s) && ValidStatuses.Contains(s.Trim()))
            .WithMessage("Complaint status must be 'In Progress', 'Resolved', or 'Dismissed'.");
    }
}

public sealed class CreatePenaltyDtoValidator : AbstractValidator<CreatePenaltyDto>
{
    private static readonly HashSet<string> ValidInvoiceActions = new(StringComparer.OrdinalIgnoreCase)
    {
        "None", "DecreaseTenantInvoice", "LandlordExpense", "AddTenantInvoice"
    };

    private static string NormalizeAction(string? raw) =>
        string.IsNullOrWhiteSpace(raw) ? "None" : raw.Trim();

    public CreatePenaltyDtoValidator()
    {
        RuleFor(x => x.Type)
            .NotEmpty().WithMessage("Penalty type is required.")
            .Must(t =>
            {
                var trimmed = t?.Trim();
                return string.Equals(trimmed, "Addition", StringComparison.OrdinalIgnoreCase)
                    || string.Equals(trimmed, "Deduction", StringComparison.OrdinalIgnoreCase);
            })
            .WithMessage("Penalty type must be 'Addition' or 'Deduction'.");

        RuleFor(x => x.Amount)
            .InclusiveBetween(0m, 1_000_000m)
            .WithMessage("Penalty amount must be between 0 and 1,000,000 EGP.");

        RuleFor(x => x.Amount)
            .Equal(0m)
            .When(x => x.ComplaintId.HasValue && NormalizeAction(x.InvoiceAction).Equals("None", StringComparison.OrdinalIgnoreCase))
            .WithMessage("A non-financial 'Penalty Only' complaint record must have Amount = 0.");

        RuleFor(x => x.Amount)
            .InclusiveBetween(0.01m, 1_000_000m)
            .When(x => !NormalizeAction(x.InvoiceAction).Equals("None", StringComparison.OrdinalIgnoreCase))
            .WithMessage("Financial action amount must be between 0.01 and 1,000,000 EGP.");

        RuleFor(x => x.Reason)
            .NotEmpty().WithMessage("Penalty reason is required.")
            .Must(r => !string.IsNullOrWhiteSpace(r) && r.Trim().Length >= 3)
            .WithMessage("Penalty reason must be at least 3 characters.")
            .MaximumLength(300);

        RuleFor(x => x.DueDays)
            .InclusiveBetween(0, 365)
            .WithMessage("Due days must be between 0 and 365.");

        RuleFor(x => x.InvoiceAction)
            .Must(a => string.IsNullOrWhiteSpace(a) || ValidInvoiceActions.Contains(a.Trim()))
            .WithMessage("Financial action must be 'None', 'DecreaseTenantInvoice', 'LandlordExpense', or 'AddTenantInvoice'.");

        RuleFor(x => x)
            .Must(x =>
            {
                var action = NormalizeAction(x.InvoiceAction);
                return x.ComplaintId.HasValue
                    || (action.Equals("None", StringComparison.OrdinalIgnoreCase)
                        && !x.TargetInvoiceId.HasValue
                        && !x.NewInvoiceDueDate.HasValue);
            })
            .WithMessage("Complaint financial actions ('DecreaseTenantInvoice', 'LandlordExpense', or 'AddTenantInvoice') are only allowed on complaint-linked penalties.");

        RuleFor(x => x.TargetInvoiceId)
            .NotNull().GreaterThan(0)
            .When(x => NormalizeAction(x.InvoiceAction).Equals("DecreaseTenantInvoice", StringComparison.OrdinalIgnoreCase))
            .WithMessage("Please select an unpaid tenant invoice to decrease.");

        RuleFor(x => x.TargetInvoiceId)
            .Null()
            .When(x => !NormalizeAction(x.InvoiceAction).Equals("DecreaseTenantInvoice", StringComparison.OrdinalIgnoreCase))
            .WithMessage("Target invoice can only be specified when decreasing an unpaid tenant invoice.");

        RuleFor(x => x.NewInvoiceDueDate)
            .Null()
            .When(x => !NormalizeAction(x.InvoiceAction).Equals("AddTenantInvoice", StringComparison.OrdinalIgnoreCase))
            .WithMessage("Invoice due date can only be specified when adding a new tenant invoice.");

        RuleFor(x => x.NewInvoiceDescription)
            .MaximumLength(200)
            .When(x => !string.IsNullOrWhiteSpace(x.NewInvoiceDescription))
            .WithMessage("Invoice description cannot exceed 200 characters.");

        RuleFor(x => x)
            .Must(x => !(x.TenantId.HasValue && x.LandlordId.HasValue))
            .WithMessage("A penalty must target either a Tenant or a Landlord, never both.");

        RuleFor(x => x)
            .Must(x => (x.RecipientUserId ?? x.TenantId ?? x.LandlordId) is > 0)
            .WithMessage("A valid Tenant or Landlord recipient must be specified.");
    }
}

public sealed class IssueBanDtoValidator : AbstractValidator<IssueBanDto>
{
    public IssueBanDtoValidator()
    {
        RuleFor(x => x.UserId)
            .GreaterThan(0).WithMessage("Please select a valid user.");

        RuleFor(x => x.Reason)
            .NotEmpty().WithMessage("Ban reason is required.")
            .Must(r => !string.IsNullOrWhiteSpace(r) && r.Trim().Length >= 3)
            .WithMessage("Ban reason must be at least 3 characters.")
            .MaximumLength(300);

        RuleFor(x => x.BanEndAt)
            .NotNull()
            .When(x => !x.IsPermanentBan)
            .WithMessage("A future ban end date and time is required for a temporary ban.");

        RuleFor(x => x.BanEndAt)
            .Must(endAt => !endAt.HasValue || AppClock.ToUtc(endAt.Value) > AppClock.UtcNowSeconds)
            .When(x => !x.IsPermanentBan)
            .WithMessage("Temporary ban end date and time must be in the future.");
    }
}

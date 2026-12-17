using FluentValidation;
using Rental_Property_website.DTOs.Expenses;
using Rental_Property_website.DTOs.Marketplace;
using Rental_Property_website.Services;

namespace Rental_Property_website.Validators;

public sealed class CreateServicePackageDtoValidator : AbstractValidator<CreateServicePackageDto>
{
    public CreateServicePackageDtoValidator()
    {
        RuleFor(x => x.Title)
            .NotEmpty().WithMessage("Package title is required.")
            .Must(v => !string.IsNullOrWhiteSpace(v)).WithMessage("Package title cannot be blank.")
            .MaximumLength(120);

        RuleFor(x => x.ServiceCategory)
            .NotEmpty().WithMessage("Service category is required.")
            .Must(v => !string.IsNullOrWhiteSpace(v)).WithMessage("Service category cannot be blank.")
            .MaximumLength(80);

        RuleFor(x => x.Description)
            .MaximumLength(500)
            .When(x => !string.IsNullOrWhiteSpace(x.Description));

        RuleFor(x => x.EstimatedTime)
            .MaximumLength(50)
            .When(x => !string.IsNullOrWhiteSpace(x.EstimatedTime));

        RuleFor(x => x.Price)
            .InclusiveBetween(0.01m, 1_000_000m)
            .WithMessage("Price must be between 0.01 and 1,000,000 EGP.");
    }
}

public sealed class UpdateServicePackageDtoValidator : AbstractValidator<UpdateServicePackageDto>
{
    public UpdateServicePackageDtoValidator()
    {
        RuleFor(x => x.Title)
            .NotEmpty().WithMessage("Package title is required.")
            .Must(v => !string.IsNullOrWhiteSpace(v)).WithMessage("Package title cannot be blank.")
            .MaximumLength(120);

        RuleFor(x => x.ServiceCategory)
            .NotEmpty().WithMessage("Service category is required.")
            .Must(v => !string.IsNullOrWhiteSpace(v)).WithMessage("Service category cannot be blank.")
            .MaximumLength(80);

        RuleFor(x => x.Description)
            .MaximumLength(500)
            .When(x => !string.IsNullOrWhiteSpace(x.Description));

        RuleFor(x => x.EstimatedTime)
            .MaximumLength(50)
            .When(x => !string.IsNullOrWhiteSpace(x.EstimatedTime));

        RuleFor(x => x.Price)
            .InclusiveBetween(0.01m, 1_000_000m)
            .WithMessage("Price must be between 0.01 and 1,000,000 EGP.");
    }
}

public sealed class CreateServiceOrderDtoValidator : AbstractValidator<CreateServiceOrderDto>
{
    public CreateServiceOrderDtoValidator()
    {
        RuleFor(x => x.MaintenanceReqId)
            .GreaterThan(0)
            .When(x => x.MaintenanceReqId.HasValue)
            .WithMessage("Invalid maintenance request ID.");

        RuleFor(x => x.Items)
            .NotEmpty().WithMessage("At least one service package must be included in the order.");

        RuleForEach(x => x.Items).ChildRules(item =>
        {
            item.RuleFor(i => i.PackageId)
                .GreaterThan(0).WithMessage("Every order item must reference a valid service package.");

            item.RuleFor(i => i.Quantity)
                .InclusiveBetween(1, 1000).WithMessage("Quantity must be between 1 and 1,000.");
        });
    }
}

public sealed class UpdateServiceOrderStatusDtoValidator : AbstractValidator<UpdateServiceOrderStatusDto>
{
    private static readonly HashSet<string> ValidStatuses = new(StringComparer.OrdinalIgnoreCase)
    {
        "Pending", "Confirmed", "In Progress", "Completed", "Cancelled"
    };

    public UpdateServiceOrderStatusDtoValidator()
    {
        RuleFor(x => x.Status)
            .NotEmpty().WithMessage("Service order status is required.")
            .Must(s => !string.IsNullOrWhiteSpace(s) && ValidStatuses.Contains(s.Trim()))
            .WithMessage("Invalid status. Allowed: Pending, Confirmed, In Progress, Completed, Cancelled.");
    }
}

public sealed class CreateLandlordExpenseDtoValidator : AbstractValidator<CreateLandlordExpenseDto>
{
    public CreateLandlordExpenseDtoValidator()
    {
        RuleFor(x => x.Amount)
            .InclusiveBetween(0.01m, 1_000_000m)
            .WithMessage("Expense amount must be between 0.01 and 1,000,000 EGP.");

        RuleFor(x => x.Description)
            .NotEmpty().WithMessage("Expense description is required.")
            .Must(d => !string.IsNullOrWhiteSpace(d) && d.Trim().Length >= 3)
            .WithMessage("Expense description must be at least 3 characters.")
            .MaximumLength(500);

        RuleFor(x => x.ExpenseDate)
            .Must(d => !d.HasValue || (d.Value >= new DateOnly(2000, 1, 1) && d.Value <= AppClock.LocalToday.AddDays(1)))
            .WithMessage("Expense date must be between 2000-01-01 and tomorrow.");
    }
}

public sealed class UpdateLandlordExpenseDtoValidator : AbstractValidator<UpdateLandlordExpenseDto>
{
    public UpdateLandlordExpenseDtoValidator()
    {
        RuleFor(x => x.Amount)
            .InclusiveBetween(0.01m, 1_000_000m)
            .WithMessage("Expense amount must be between 0.01 and 1,000,000 EGP.");

        RuleFor(x => x.Description)
            .NotEmpty().WithMessage("Expense description is required.")
            .Must(d => !string.IsNullOrWhiteSpace(d) && d.Trim().Length >= 3)
            .WithMessage("Expense description must be at least 3 characters.")
            .MaximumLength(500);

        RuleFor(x => x.ExpenseDate)
            .Must(d => !d.HasValue || (d.Value >= new DateOnly(2000, 1, 1) && d.Value <= AppClock.LocalToday.AddDays(1)))
            .WithMessage("Expense date must be between 2000-01-01 and tomorrow.");
    }
}

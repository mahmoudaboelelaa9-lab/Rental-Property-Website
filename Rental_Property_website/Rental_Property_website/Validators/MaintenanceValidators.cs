using FluentValidation;
using Rental_Property_website.DTOs.Maintenance;

namespace Rental_Property_website.Validators;

public sealed class CreateMaintenanceRequestValidator : AbstractValidator<CreateMaintenanceRequestDto>
{
    public CreateMaintenanceRequestValidator()
    {
        RuleFor(x => x.LeaseId)
            .GreaterThan(0).WithMessage("A valid lease must be selected.");

        RuleFor(x => x.Description)
            .NotEmpty().WithMessage("Issue description is required.")
            .Must(v => !string.IsNullOrWhiteSpace(v) && v.Trim().Length >= 5)
            .WithMessage("Issue description must be at least 5 characters.")
            .MaximumLength(500);
    }
}

public sealed class StartMaintenanceValidator : AbstractValidator<StartMaintenanceDto>
{
    public StartMaintenanceValidator()
    {
        RuleFor(x => x.EstimatedCost)
            .InclusiveBetween(0.01m, 1_000_000m)
            .When(x => x.EstimatedCost.HasValue)
            .WithMessage("Estimated cost must be between 0.01 and 1,000,000 EGP.");

        RuleFor(x => x.ResolutionMethod)
            .MaximumLength(200)
            .When(x => !string.IsNullOrWhiteSpace(x.ResolutionMethod));
    }
}

public sealed class UpdateMaintenanceValidator : AbstractValidator<UpdateMaintenanceDto>
{
    public UpdateMaintenanceValidator()
    {
        RuleFor(x => x.EstimatedCost)
            .InclusiveBetween(0.01m, 1_000_000m)
            .When(x => x.EstimatedCost.HasValue)
            .WithMessage("Estimated cost must be between 0.01 and 1,000,000 EGP.");

        RuleFor(x => x.ResolutionMethod)
            .MaximumLength(200)
            .When(x => !string.IsNullOrWhiteSpace(x.ResolutionMethod));
    }
}

public sealed class ResolveMaintenanceInternalValidator : AbstractValidator<ResolveMaintenanceInternalDto>
{
    public ResolveMaintenanceInternalValidator()
    {
        RuleFor(x => x.ServiceOrderId)
            .GreaterThan(0).WithMessage("Please select a valid service order.");

        RuleFor(x => x.Description)
            .MaximumLength(500)
            .When(x => !string.IsNullOrWhiteSpace(x.Description));

        RuleFor(x => x.ResolutionMethod)
            .MaximumLength(200)
            .When(x => !string.IsNullOrWhiteSpace(x.ResolutionMethod));
    }
}

public sealed class ResolveMaintenanceExternalValidator : AbstractValidator<ResolveMaintenanceExternalDto>
{
    public ResolveMaintenanceExternalValidator()
    {
        RuleFor(x => x.Amount)
            .InclusiveBetween(0.01m, 1_000_000m)
            .WithMessage("Repair cost must be between 0.01 and 1,000,000 EGP.");

        RuleFor(x => x.Description)
            .NotEmpty().WithMessage("Repair description is required.")
            .Must(v => !string.IsNullOrWhiteSpace(v) && v.Trim().Length >= 3)
            .WithMessage("Repair description must be at least 3 characters.")
            .MaximumLength(500);

        RuleFor(x => x.ResolutionMethod)
            .MaximumLength(200)
            .When(x => !string.IsNullOrWhiteSpace(x.ResolutionMethod));
    }
}

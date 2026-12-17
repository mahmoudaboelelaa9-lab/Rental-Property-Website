using FluentValidation;
using Rental_Property_website.DTOs.Inspections;

namespace Rental_Property_website.Validators;

public sealed class CreateInspectionReportValidator : AbstractValidator<CreateInspectionReportDto>
{
    public CreateInspectionReportValidator()
    {
        RuleFor(x => x.LeaseId)
            .GreaterThan(0).WithMessage("A valid lease must be selected.");

        RuleFor(x => x.Description)
            .MaximumLength(500)
            .When(x => !string.IsNullOrWhiteSpace(x.Description));
    }
}

public sealed class DamageRecordInputValidator : AbstractValidator<DamageRecordInputDto>
{
    public DamageRecordInputValidator()
    {
        RuleFor(x => x.Description)
            .NotEmpty().WithMessage("Damage description is required.")
            .Must(v => !string.IsNullOrWhiteSpace(v) && v.Trim().Length >= 3)
            .WithMessage("Damage description must be at least 3 characters.")
            .MaximumLength(300);

        RuleFor(x => x.Cost)
            .InclusiveBetween(0.01m, 1_000_000m)
            .WithMessage("Damage cost must be between 0.01 and 1,000,000 EGP.");
    }
}

public sealed class FinalizeDepositSettlementValidator : AbstractValidator<FinalizeDepositSettlementDto>
{
    public FinalizeDepositSettlementValidator()
    {
        RuleFor(x => x.DueDays)
            .InclusiveBetween(0, 90)
            .WithMessage("Settlement invoice due days must be between 0 and 90.");
    }
}

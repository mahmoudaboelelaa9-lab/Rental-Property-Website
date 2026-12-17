using FluentValidation;
using Rental_Property_website.DTOs.Viewings;
using Rental_Property_website.Services;

namespace Rental_Property_website.Validators;

public sealed class CreateViewingDtoValidator : AbstractValidator<CreateViewingDto>
{
    public CreateViewingDtoValidator()
    {
        RuleFor(x => x.PropertyId)
            .GreaterThan(0).WithMessage("Invalid property ID.");

        RuleFor(x => x.ViewingTime)
            .NotEmpty().WithMessage("Viewing time is required.")
            .MaximumLength(20)
            .Must(t => !string.IsNullOrWhiteSpace(t) && TimeOnly.TryParse(t.Trim(), out _))
            .WithMessage("Invalid viewingTime format. Use HH:mm (e.g. 14:30).");

        RuleFor(x => x)
            .Must(x =>
            {
                if (string.IsNullOrWhiteSpace(x.ViewingTime) || !TimeOnly.TryParse(x.ViewingTime.Trim(), out var parsed))
                    return true;
                var normalized = new TimeOnly(parsed.Hour, parsed.Minute, 0);
                return x.ViewingDate.ToDateTime(normalized) > AppClock.LocalNow;
            })
            .WithMessage("Viewing date and time must be in the future.");

        RuleFor(x => x.FeedbackNotes)
            .MaximumLength(500)
            .When(x => !string.IsNullOrWhiteSpace(x.FeedbackNotes));
    }
}

public sealed class UpdateViewingStatusDtoValidator : AbstractValidator<UpdateViewingStatusDto>
{
    private static readonly HashSet<string> ValidStatuses = new(StringComparer.OrdinalIgnoreCase)
    {
        "Scheduled", "Completed", "Cancelled", "No-Show"
    };

    public UpdateViewingStatusDtoValidator()
    {
        RuleFor(x => x.Status)
            .NotEmpty().WithMessage("Viewing status is required.")
            .Must(s => !string.IsNullOrWhiteSpace(s) && ValidStatuses.Contains(s.Trim()))
            .WithMessage("Invalid status. Allowed: Scheduled, Completed, Cancelled, No-Show.");

        RuleFor(x => x.FeedbackNotes)
            .MaximumLength(500)
            .When(x => !string.IsNullOrWhiteSpace(x.FeedbackNotes));
    }
}

public sealed class CancelViewingDtoValidator : AbstractValidator<CancelViewingDto>
{
    public CancelViewingDtoValidator()
    {
        RuleFor(x => x.FeedbackNotes)
            .MaximumLength(500)
            .When(x => !string.IsNullOrWhiteSpace(x.FeedbackNotes));
    }
}

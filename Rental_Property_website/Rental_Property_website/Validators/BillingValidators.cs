using FluentValidation;
using Rental_Property_website.DTOs.Billing;

namespace Rental_Property_website.Validators;

public sealed class PayInvoiceDtoValidator : AbstractValidator<PayInvoiceDto>
{
    private static readonly HashSet<string> ValidPaymentMethods = new(StringComparer.OrdinalIgnoreCase)
    {
        "Bank Transfer", "Credit Card", "Debit Card", "Cash", "Digital Wallet"
    };

    public PayInvoiceDtoValidator()
    {
        RuleFor(x => x.AmountPaid)
            .InclusiveBetween(0.01m, 1_000_000m)
            .WithMessage("Payment amount must be between 0.01 and 1,000,000 EGP.");

        RuleFor(x => x.Method)
            .NotEmpty().WithMessage("Payment method is required.")
            .Must(m => !string.IsNullOrWhiteSpace(m) && ValidPaymentMethods.Contains(m.Trim()))
            .WithMessage("Invalid payment method. Allowed: Bank Transfer, Credit Card, Debit Card, Cash, Digital Wallet.");
    }
}

public sealed class AdjustInvoiceDtoValidator : AbstractValidator<AdjustInvoiceDto>
{
    public AdjustInvoiceDtoValidator()
    {
        RuleFor(x => x.AdjustmentAmount)
            .NotEqual(0m).WithMessage("Adjustment amount cannot be zero.")
            .InclusiveBetween(-1_000_000m, 1_000_000m)
            .WithMessage("Adjustment amount must be between -1,000,000 and 1,000,000 EGP.");

        RuleFor(x => x.Reason)
            .NotEmpty().WithMessage("A reason is required for every invoice adjustment.")
            .Must(r => !string.IsNullOrWhiteSpace(r) && r.Trim().Length >= 3)
            .WithMessage("Adjustment reason must be at least 3 characters.")
            .MaximumLength(300);

        RuleFor(x => x.ComplaintId)
            .GreaterThan(0)
            .When(x => x.ComplaintId.HasValue)
            .WithMessage("Invalid complaint ID.");
    }
}

public sealed class UpdateInvoiceStatusDtoValidator : AbstractValidator<UpdateInvoiceStatusDto>
{
    private static readonly HashSet<string> ValidStatuses = new(StringComparer.OrdinalIgnoreCase)
    {
        "Unpaid", "Paid", "Partially Paid", "Overdue", "Cancelled"
    };

    public UpdateInvoiceStatusDtoValidator()
    {
        RuleFor(x => x.Status)
            .NotEmpty().WithMessage("Invoice status is required.")
            .Must(s => !string.IsNullOrWhiteSpace(s) && ValidStatuses.Contains(s.Trim()))
            .WithMessage("Invalid invoice status. Allowed: Unpaid, Paid, Partially Paid, Overdue, Cancelled.");
    }
}

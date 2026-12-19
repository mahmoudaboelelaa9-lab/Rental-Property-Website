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

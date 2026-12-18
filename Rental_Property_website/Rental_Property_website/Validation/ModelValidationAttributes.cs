using System.ComponentModel.DataAnnotations;
using Rental_Property_website.Services;

namespace Rental_Property_website.Validation;

[AttributeUsage(AttributeTargets.Class, AllowMultiple = true, Inherited = true)]
public sealed class DateOnlyRangeAttribute : ValidationAttribute
{
    private static readonly string[] RequestMemberNames = ["request"];
    private readonly string _startProperty;
    private readonly string _endProperty;

    public bool AllowEqual { get; set; }
    public string? WhenProperty { get; set; }
    public object? WhenValue { get; set; }

    public DateOnlyRangeAttribute(string startProperty, string endProperty)
    {
        ArgumentException.ThrowIfNullOrWhiteSpace(startProperty);
        ArgumentException.ThrowIfNullOrWhiteSpace(endProperty);
        _startProperty = startProperty;
        _endProperty = endProperty;
    }

    protected override ValidationResult? IsValid(object? value, ValidationContext validationContext)
    {
        if (value is null)
            return ValidationResult.Success;

        var objectType = value.GetType();

        if (!string.IsNullOrWhiteSpace(WhenProperty))
        {
            var conditionProp = objectType.GetProperty(WhenProperty)
                ?? throw new InvalidOperationException($"Property '{WhenProperty}' was not found on '{objectType.Name}'.");
            if (!Equals(conditionProp.GetValue(value), WhenValue))
                return ValidationResult.Success;
        }

        var startProp = objectType.GetProperty(_startProperty)
            ?? throw new InvalidOperationException($"Property '{_startProperty}' was not found on '{objectType.Name}'.");
        var endProp = objectType.GetProperty(_endProperty)
            ?? throw new InvalidOperationException($"Property '{_endProperty}' was not found on '{objectType.Name}'.");

        var start = startProp.GetValue(value) as DateOnly?;
        var end = endProp.GetValue(value) as DateOnly?;

        if (!start.HasValue || !end.HasValue)
            return ValidationResult.Success;

        var isValid = AllowEqual ? start.Value <= end.Value : end.Value > start.Value;
        return isValid
            ? ValidationResult.Success
            : new ValidationResult(FormatErrorMessage(validationContext.DisplayName), RequestMemberNames);
    }
}

[AttributeUsage(AttributeTargets.Class, AllowMultiple = true, Inherited = true)]
public sealed class DecimalRangeComparisonAttribute : ValidationAttribute
{
    private static readonly string[] RequestMemberNames = ["request"];
    private readonly string _minProperty;
    private readonly string _maxProperty;

    public DecimalRangeComparisonAttribute(string minProperty, string maxProperty)
    {
        ArgumentException.ThrowIfNullOrWhiteSpace(minProperty);
        ArgumentException.ThrowIfNullOrWhiteSpace(maxProperty);
        _minProperty = minProperty;
        _maxProperty = maxProperty;
    }

    protected override ValidationResult? IsValid(object? value, ValidationContext validationContext)
    {
        if (value is null)
            return ValidationResult.Success;

        var objectType = value.GetType();
        var minProp = objectType.GetProperty(_minProperty)
            ?? throw new InvalidOperationException($"Property '{_minProperty}' was not found on '{objectType.Name}'.");
        var maxProp = objectType.GetProperty(_maxProperty)
            ?? throw new InvalidOperationException($"Property '{_maxProperty}' was not found on '{objectType.Name}'.");

        var min = minProp.GetValue(value) as decimal?;
        var max = maxProp.GetValue(value) as decimal?;

        if (!min.HasValue || !max.HasValue || min.Value <= max.Value)
            return ValidationResult.Success;

        return new ValidationResult(FormatErrorMessage(validationContext.DisplayName), RequestMemberNames);
    }
}

[AttributeUsage(AttributeTargets.Class, AllowMultiple = true, Inherited = true)]
public sealed class MutuallyExclusivePropertiesAttribute : ValidationAttribute
{
    private static readonly string[] RequestMemberNames = ["request"];
    private readonly string _firstProperty;
    private readonly string _secondProperty;

    public MutuallyExclusivePropertiesAttribute(string firstProperty, string secondProperty)
    {
        ArgumentException.ThrowIfNullOrWhiteSpace(firstProperty);
        ArgumentException.ThrowIfNullOrWhiteSpace(secondProperty);
        _firstProperty = firstProperty;
        _secondProperty = secondProperty;
    }

    protected override ValidationResult? IsValid(object? value, ValidationContext validationContext)
    {
        if (value is null)
            return ValidationResult.Success;

        var objectType = value.GetType();
        var firstProp = objectType.GetProperty(_firstProperty)
            ?? throw new InvalidOperationException($"Property '{_firstProperty}' was not found on '{objectType.Name}'.");
        var secondProp = objectType.GetProperty(_secondProperty)
            ?? throw new InvalidOperationException($"Property '{_secondProperty}' was not found on '{objectType.Name}'.");

        var firstVal = firstProp.GetValue(value);
        var secondVal = secondProp.GetValue(value);

        if (firstVal is not null && secondVal is not null)
            return new ValidationResult(FormatErrorMessage(validationContext.DisplayName), RequestMemberNames);

        return ValidationResult.Success;
    }
}

[AttributeUsage(AttributeTargets.Class, AllowMultiple = true, Inherited = true)]
public sealed class CoalescedPositiveIntAttribute : ValidationAttribute
{
    private static readonly string[] RequestMemberNames = ["request"];
    private readonly string[] _propertyNames;

    public CoalescedPositiveIntAttribute(params string[] propertyNames)
    {
        ArgumentNullException.ThrowIfNull(propertyNames);
        if (propertyNames.Length == 0)
            throw new ArgumentException("At least one property name must be provided.", nameof(propertyNames));

        _propertyNames = propertyNames;
    }

    protected override ValidationResult? IsValid(object? value, ValidationContext validationContext)
    {
        if (value is null)
            return ValidationResult.Success;

        var objectType = value.GetType();
        int? firstNonNull = null;

        foreach (var propName in _propertyNames)
        {
            var prop = objectType.GetProperty(propName)
                ?? throw new InvalidOperationException($"Property '{propName}' was not found on '{objectType.Name}'.");

            if (prop.GetValue(value) is int intVal)
            {
                firstNonNull = intVal;
                break;
            }
        }

        if (firstNonNull is > 0)
            return ValidationResult.Success;

        return new ValidationResult(FormatErrorMessage(validationContext.DisplayName), RequestMemberNames);
    }
}

[AttributeUsage(AttributeTargets.Class, AllowMultiple = true, Inherited = true)]
public sealed class FutureViewingDateTimeAttribute : ValidationAttribute
{
    private static readonly string[] RequestMemberNames = ["request"];
    private readonly string _dateProperty;
    private readonly string _timeProperty;

    public FutureViewingDateTimeAttribute(string dateProperty, string timeProperty)
    {
        ArgumentException.ThrowIfNullOrWhiteSpace(dateProperty);
        ArgumentException.ThrowIfNullOrWhiteSpace(timeProperty);
        _dateProperty = dateProperty;
        _timeProperty = timeProperty;
    }

    protected override ValidationResult? IsValid(object? value, ValidationContext validationContext)
    {
        if (value is null)
            return ValidationResult.Success;

        var objectType = value.GetType();
        var dateProp = objectType.GetProperty(_dateProperty)
            ?? throw new InvalidOperationException($"Property '{_dateProperty}' was not found on '{objectType.Name}'.");
        var timeProp = objectType.GetProperty(_timeProperty)
            ?? throw new InvalidOperationException($"Property '{_timeProperty}' was not found on '{objectType.Name}'.");

        if (dateProp.GetValue(value) is not DateOnly viewingDate)
            return ValidationResult.Success;

        var viewingTime = timeProp.GetValue(value) as string;
        if (string.IsNullOrWhiteSpace(viewingTime) || !TimeOnly.TryParse(viewingTime.Trim(), out var parsed))
            return ValidationResult.Success;

        var normalized = new TimeOnly(parsed.Hour, parsed.Minute, 0);
        if (viewingDate.ToDateTime(normalized) > AppClock.LocalNow)
            return ValidationResult.Success;

        return new ValidationResult(FormatErrorMessage(validationContext.DisplayName), RequestMemberNames);
    }
}

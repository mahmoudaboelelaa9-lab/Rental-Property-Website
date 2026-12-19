using System.Collections;
using System.ComponentModel.DataAnnotations;
using System.Globalization;
using System.Text.RegularExpressions;
using Rental_Property_website.Services;

namespace Rental_Property_website.Validation;

[AttributeUsage(AttributeTargets.Property | AttributeTargets.Field | AttributeTargets.Parameter, AllowMultiple = false)]
public sealed class TrimmedMinLengthAttribute : ValidationAttribute
{
    private readonly int _minLength;

    public TrimmedMinLengthAttribute(int minLength)
    {
        if (minLength < 0)
            throw new ArgumentOutOfRangeException(nameof(minLength));

        _minLength = minLength;
    }

    protected override ValidationResult? IsValid(object? value, ValidationContext validationContext)
    {
        if (value is not string str || string.IsNullOrWhiteSpace(str))
            return ValidationResult.Success;

        if (str.Trim().Length >= _minLength)
            return ValidationResult.Success;

        return CreateFailure(validationContext);
    }

    private ValidationResult CreateFailure(ValidationContext validationContext)
    {
        var memberNames = validationContext.MemberName is { Length: > 0 } member
            ? new[] { member }
            : null;
        return new ValidationResult(FormatErrorMessage(validationContext.DisplayName), memberNames);
    }
}

[AttributeUsage(AttributeTargets.Property | AttributeTargets.Field | AttributeTargets.Parameter, AllowMultiple = false)]
public sealed class AllowedStringValuesAttribute : ValidationAttribute
{
    private readonly HashSet<string> _allowed;

    public AllowedStringValuesAttribute(params string[] allowedValues)
        : this(ignoreCase: true, allowedValues)
    {
    }

    public AllowedStringValuesAttribute(bool ignoreCase, params string[] allowedValues)
    {
        ArgumentNullException.ThrowIfNull(allowedValues);
        var comparer = ignoreCase ? StringComparer.OrdinalIgnoreCase : StringComparer.Ordinal;
        _allowed = new HashSet<string>(allowedValues, comparer);
    }

    protected override ValidationResult? IsValid(object? value, ValidationContext validationContext)
    {
        if (value is not string str || string.IsNullOrWhiteSpace(str))
            return ValidationResult.Success;

        if (_allowed.Contains(str.Trim()))
            return ValidationResult.Success;

        var memberNames = validationContext.MemberName is { Length: > 0 } member
            ? new[] { member }
            : null;
        return new ValidationResult(FormatErrorMessage(validationContext.DisplayName), memberNames);
    }
}

[AttributeUsage(AttributeTargets.Property | AttributeTargets.Field | AttributeTargets.Parameter, AllowMultiple = false)]
public sealed class GmailAddressAttribute : ValidationAttribute
{
    private static readonly Regex GmailRegex =
        new(@"^[a-zA-Z0-9._%+-]+@gmail\.com$", RegexOptions.IgnoreCase | RegexOptions.Compiled);

    protected override ValidationResult? IsValid(object? value, ValidationContext validationContext)
    {
        if (value is not string str || string.IsNullOrWhiteSpace(str))
            return ValidationResult.Success;

        if (GmailRegex.IsMatch(str.Trim()))
            return ValidationResult.Success;

        var memberNames = validationContext.MemberName is { Length: > 0 } member
            ? new[] { member }
            : null;
        return new ValidationResult(FormatErrorMessage(validationContext.DisplayName), memberNames);
    }
}

[AttributeUsage(AttributeTargets.Property | AttributeTargets.Field | AttributeTargets.Parameter, AllowMultiple = false)]
public sealed class TrimmedRegularExpressionAttribute : ValidationAttribute
{
    private readonly Regex _regex;

    public TrimmedRegularExpressionAttribute(string pattern)
    {
        ArgumentException.ThrowIfNullOrEmpty(pattern);
        _regex = new Regex(pattern, RegexOptions.Compiled);
    }

    protected override ValidationResult? IsValid(object? value, ValidationContext validationContext)
    {
        if (value is not string str || string.IsNullOrWhiteSpace(str))
            return ValidationResult.Success;

        if (_regex.IsMatch(str.Trim()))
            return ValidationResult.Success;

        var memberNames = validationContext.MemberName is { Length: > 0 } member
            ? new[] { member }
            : null;
        return new ValidationResult(FormatErrorMessage(validationContext.DisplayName), memberNames);
    }
}

[AttributeUsage(AttributeTargets.Property | AttributeTargets.Field | AttributeTargets.Parameter, AllowMultiple = false)]
public sealed class NotZeroDecimalAttribute : ValidationAttribute
{
    protected override ValidationResult? IsValid(object? value, ValidationContext validationContext)
    {
        if (value is not decimal d || d != 0m)
            return ValidationResult.Success;

        var memberNames = validationContext.MemberName is { Length: > 0 } member
            ? new[] { member }
            : null;
        return new ValidationResult(FormatErrorMessage(validationContext.DisplayName), memberNames);
    }
}

[AttributeUsage(AttributeTargets.Property | AttributeTargets.Field | AttributeTargets.Parameter, AllowMultiple = false)]
public sealed class PositiveIntCollectionAttribute : ValidationAttribute
{
    protected override ValidationResult? IsValid(object? value, ValidationContext validationContext)
    {
        if (value is null)
            return ValidationResult.Success;

        if (value is IEnumerable<int> ints && ints.All(id => id > 0))
            return ValidationResult.Success;

        if (value is IEnumerable enumerable)
        {
            var allPositive = true;
            foreach (var item in enumerable)
            {
                if (item is not int id || id <= 0)
                {
                    allPositive = false;
                    break;
                }
            }

            if (allPositive)
                return ValidationResult.Success;
        }

        var memberNames = validationContext.MemberName is { Length: > 0 } member
            ? new[] { member }
            : null;
        return new ValidationResult(FormatErrorMessage(validationContext.DisplayName), memberNames);
    }
}

[AttributeUsage(AttributeTargets.Property | AttributeTargets.Field | AttributeTargets.Parameter, AllowMultiple = false)]
public sealed class ValidTimeOnlyAttribute : ValidationAttribute
{
    protected override ValidationResult? IsValid(object? value, ValidationContext validationContext)
    {
        if (value is not string str || string.IsNullOrWhiteSpace(str))
            return ValidationResult.Success;

        if (TimeOnly.TryParse(str.Trim(), out _))
            return ValidationResult.Success;

        var memberNames = validationContext.MemberName is { Length: > 0 } member
            ? new[] { member }
            : null;
        return new ValidationResult(FormatErrorMessage(validationContext.DisplayName), memberNames);
    }
}

[AttributeUsage(AttributeTargets.Property | AttributeTargets.Field | AttributeTargets.Parameter, AllowMultiple = false)]
public sealed class LocalDateOnlyBoundsAttribute : ValidationAttribute
{
    public string? MinDate { get; set; }
    public bool MinIsToday { get; set; }
    public bool MaxIsToday { get; set; }
    public int MaxOffsetDays { get; set; }

    protected override ValidationResult? IsValid(object? value, ValidationContext validationContext)
    {
        if (value is not DateOnly date)
            return ValidationResult.Success;

        var today = AppClock.LocalToday;

        if (!string.IsNullOrWhiteSpace(MinDate))
        {
            var minDate = DateOnly.ParseExact(MinDate, "yyyy-MM-dd", CultureInfo.InvariantCulture);
            if (date < minDate)
                return CreateFailure(validationContext);
        }

        if (MinIsToday && date < today)
            return CreateFailure(validationContext);

        if (MaxIsToday && date > today.AddDays(MaxOffsetDays))
            return CreateFailure(validationContext);

        return ValidationResult.Success;
    }

    private ValidationResult CreateFailure(ValidationContext validationContext)
    {
        var memberNames = validationContext.MemberName is { Length: > 0 } member
            ? new[] { member }
            : null;
        return new ValidationResult(FormatErrorMessage(validationContext.DisplayName), memberNames);
    }
}

[AttributeUsage(AttributeTargets.Property | AttributeTargets.Field | AttributeTargets.Parameter, AllowMultiple = false)]
public sealed class RequiredWhenAttribute : ValidationAttribute
{
    private readonly string _conditionProperty;
    private readonly object? _expectedValue;

    public RequiredWhenAttribute(string conditionProperty, object? expectedValue)
    {
        ArgumentException.ThrowIfNullOrWhiteSpace(conditionProperty);
        _conditionProperty = conditionProperty;
        _expectedValue = expectedValue;
    }

    protected override ValidationResult? IsValid(object? value, ValidationContext validationContext)
    {
        var property = validationContext.ObjectType.GetProperty(_conditionProperty)
            ?? throw new InvalidOperationException($"Property '{_conditionProperty}' was not found on '{validationContext.ObjectType.Name}'.");

        var actualCondition = property.GetValue(validationContext.ObjectInstance);
        if (!Equals(actualCondition, _expectedValue))
            return ValidationResult.Success;

        var isEmpty = value is null || (value is string s && string.IsNullOrWhiteSpace(s));
        if (!isEmpty)
            return ValidationResult.Success;

        var memberNames = validationContext.MemberName is { Length: > 0 } member
            ? new[] { member }
            : null;
        return new ValidationResult(FormatErrorMessage(validationContext.DisplayName), memberNames);
    }
}

[AttributeUsage(AttributeTargets.Property | AttributeTargets.Field | AttributeTargets.Parameter, AllowMultiple = false)]
public sealed class FutureUtcDateTimeWhenAttribute : ValidationAttribute
{
    private readonly string _conditionProperty;
    private readonly object? _expectedValue;

    public FutureUtcDateTimeWhenAttribute(string conditionProperty, object? expectedValue)
    {
        ArgumentException.ThrowIfNullOrWhiteSpace(conditionProperty);
        _conditionProperty = conditionProperty;
        _expectedValue = expectedValue;
    }

    protected override ValidationResult? IsValid(object? value, ValidationContext validationContext)
    {
        var property = validationContext.ObjectType.GetProperty(_conditionProperty)
            ?? throw new InvalidOperationException($"Property '{_conditionProperty}' was not found on '{validationContext.ObjectType.Name}'.");

        var actualCondition = property.GetValue(validationContext.ObjectInstance);
        if (!Equals(actualCondition, _expectedValue))
            return ValidationResult.Success;

        if (value is not DateTime dt)
            return ValidationResult.Success;

        if (AppClock.ToUtc(dt) > AppClock.UtcNowSeconds)
            return ValidationResult.Success;

        var memberNames = validationContext.MemberName is { Length: > 0 } member
            ? new[] { member }
            : null;
        return new ValidationResult(FormatErrorMessage(validationContext.DisplayName), memberNames);
    }
}

[AttributeUsage(AttributeTargets.Property | AttributeTargets.Field | AttributeTargets.Parameter, AllowMultiple = false)]
public sealed class NotEqualToPropertyAttribute : ValidationAttribute
{
    private readonly string _otherProperty;

    public NotEqualToPropertyAttribute(string otherProperty)
    {
        ArgumentException.ThrowIfNullOrWhiteSpace(otherProperty);
        _otherProperty = otherProperty;
    }

    protected override ValidationResult? IsValid(object? value, ValidationContext validationContext)
    {
        if (value is null || (value is string s && string.IsNullOrWhiteSpace(s)))
            return ValidationResult.Success;

        var property = validationContext.ObjectType.GetProperty(_otherProperty)
            ?? throw new InvalidOperationException($"Property '{_otherProperty}' was not found on '{validationContext.ObjectType.Name}'.");

        var otherValue = property.GetValue(validationContext.ObjectInstance);
        var areEqual = value is string currentStr && otherValue is string otherStr
            ? string.Equals(currentStr, otherStr, StringComparison.Ordinal)
            : Equals(value, otherValue);

        if (!areEqual)
            return ValidationResult.Success;

        var memberNames = validationContext.MemberName is { Length: > 0 } member
            ? new[] { member }
            : null;
        return new ValidationResult(FormatErrorMessage(validationContext.DisplayName), memberNames);
    }
}

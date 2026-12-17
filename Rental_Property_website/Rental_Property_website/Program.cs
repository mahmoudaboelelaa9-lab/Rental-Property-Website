using System.Security.Cryptography;
using System.Text;
using System.Text.Json;
using System.Text.Json.Serialization;
using System.Threading.RateLimiting;
using FluentValidation;
using Microsoft.AspNetCore.Authentication.JwtBearer;
using Microsoft.AspNetCore.Mvc;
using Microsoft.Data.SqlClient;
using Microsoft.EntityFrameworkCore;
using Microsoft.IdentityModel.Tokens;
using Microsoft.OpenApi.Models;
using Rental_Property_website.Data;
using Rental_Property_website.Extensions;
using Rental_Property_website.Middleware;
using Rental_Property_website.Options;
using Rental_Property_website.Security;
using Rental_Property_website.Validation;

var builder = WebApplication.CreateBuilder(args);

builder.Services.Configure<JwtOptions>(builder.Configuration.GetSection(JwtOptions.SectionName));
builder.Services.Configure<EmailSettingsOptions>(builder.Configuration.GetSection(EmailSettingsOptions.SectionName));
builder.Services.Configure<CorsOptions>(builder.Configuration.GetSection(CorsOptions.SectionName));

var configuredJwtKey = builder.Configuration[$"{JwtOptions.SectionName}:Key"];
string effectiveJwtKey;
var usingEphemeralDevKey = false;

if (!string.IsNullOrWhiteSpace(configuredJwtKey))
{
    if (configuredJwtKey.Length < 32 && !builder.Environment.IsDevelopment())
    {
        throw new InvalidOperationException("Jwt:Key must be at least 32 characters in non-development environments.");
    }
    effectiveJwtKey = configuredJwtKey;
}
else if (builder.Environment.IsDevelopment())
{
    // Ephemeral dev-only signing key so no secret is ever hardcoded in source or appsettings.json.
    effectiveJwtKey = Convert.ToBase64String(RandomNumberGenerator.GetBytes(48));
    usingEphemeralDevKey = true;
}
else
{
    throw new InvalidOperationException(
        "Jwt:Key is not configured. Set it via User Secrets or environment variables (Jwt__Key).");
}

builder.Services.PostConfigure<JwtOptions>(opts =>
{
    if (string.IsNullOrWhiteSpace(opts.Key))
        opts.Key = effectiveJwtKey;
});

var jwtIssuer = builder.Configuration[$"{JwtOptions.SectionName}:Issuer"] ?? "RentalPropertyAPI";
var jwtAudience = builder.Configuration[$"{JwtOptions.SectionName}:Audience"] ?? "RentalPropertyClient";

var corsOptions = builder.Configuration.GetSection(CorsOptions.SectionName).Get<CorsOptions>() ?? new CorsOptions();
var allowedOrigins = corsOptions.AllowedOrigins
    .Where(o => !string.IsNullOrWhiteSpace(o))
    .Select(o => o.Trim().TrimEnd('/'))
    .Distinct(StringComparer.OrdinalIgnoreCase)
    .ToArray();

if (allowedOrigins.Length == 0)
{
    allowedOrigins =
    [
        "http://localhost:5173",
        "https://localhost:5173",
        "http://localhost:3000",
        "http://localhost:4173"
    ];
}

builder.Services.AddControllers(options =>
    {
        options.Filters.Add<FluentValidationActionFilter>();
    })
    .ConfigureApiBehaviorOptions(options =>
    {
        options.InvalidModelStateResponseFactory = context =>
        {
            var problem = new ValidationProblemDetails(context.ModelState)
            {
                Type = "https://httpstatuses.com/400",
                Title = "Validation Failed",
                Status = StatusCodes.Status400BadRequest,
                Detail = "One or more validation errors occurred.",
                Instance = context.HttpContext.Request.Path
            };
            problem.Extensions["traceId"] = context.HttpContext.TraceIdentifier;
            problem.Extensions["code"] = "VALIDATION_ERROR";

            return new BadRequestObjectResult(problem)
            {
                ContentTypes = { "application/problem+json" }
            };
        };
    })
    .AddJsonOptions(options =>
    {
        options.JsonSerializerOptions.ReferenceHandler = ReferenceHandler.IgnoreCycles;
    });

builder.Services.AddValidatorsFromAssemblyContaining<Program>();
builder.Services.AddHttpClient();

builder.Services.AddProblemDetails();
builder.Services.AddExceptionHandler<GlobalExceptionHandler>();

var rawConnectionString = builder.Configuration.GetConnectionString("DefaultConnection");
var effectiveConnectionString = rawConnectionString;
if (!string.IsNullOrWhiteSpace(rawConnectionString))
{
    var csb = new SqlConnectionStringBuilder(rawConnectionString)
    {
        Pooling = false,
        ConnectTimeout = 30,
        ConnectRetryCount = 3,
        ConnectRetryInterval = 5
    };
    effectiveConnectionString = csb.ConnectionString;
}

builder.Services.AddDbContext<AppDbContext>(
    options => options.UseSqlServer(effectiveConnectionString, sqlOptions =>
    {
        sqlOptions.CommandTimeout(60);
    }),
    contextLifetime: ServiceLifetime.Scoped,
    optionsLifetime: ServiceLifetime.Scoped);

builder.Services.AddMemoryCache();
builder.Services.AddApplicationServices();

builder.Services.AddRateLimiter(options =>
{
    options.RejectionStatusCode = StatusCodes.Status429TooManyRequests;

    options.AddPolicy(RateLimitPolicies.AuthStrict, httpContext =>
        RateLimitPartition.GetFixedWindowLimiter(
            partitionKey: httpContext.Connection.RemoteIpAddress?.ToString() ?? "unknown",
            factory: _ => new FixedWindowRateLimiterOptions
            {
                PermitLimit = 10,
                Window = TimeSpan.FromMinutes(1),
                QueueLimit = 0,
                AutoReplenishment = true
            }));

    options.AddPolicy(RateLimitPolicies.OtpEmail, httpContext =>
        RateLimitPartition.GetFixedWindowLimiter(
            partitionKey: httpContext.Connection.RemoteIpAddress?.ToString() ?? "unknown",
            factory: _ => new FixedWindowRateLimiterOptions
            {
                PermitLimit = 5,
                Window = TimeSpan.FromMinutes(5),
                QueueLimit = 0,
                AutoReplenishment = true
            }));

    options.AddPolicy(RateLimitPolicies.GlobalApi, httpContext =>
        RateLimitPartition.GetSlidingWindowLimiter(
            partitionKey: httpContext.Connection.RemoteIpAddress?.ToString() ?? "unknown",
            factory: _ => new SlidingWindowRateLimiterOptions
            {
                PermitLimit = 120,
                Window = TimeSpan.FromMinutes(1),
                SegmentsPerWindow = 4,
                QueueLimit = 0,
                AutoReplenishment = true
            }));

    options.OnRejected = async (context, cancellationToken) =>
    {
        var logger = context.HttpContext.RequestServices
            .GetRequiredService<ILoggerFactory>()
            .CreateLogger("RateLimiter");

        var clientIp = context.HttpContext.Connection.RemoteIpAddress?.ToString() ?? "unknown";
        logger.LogWarning(
            "Rate limit exceeded for {Method} {Path} from IP {ClientIp} (TraceId: {TraceId})",
            context.HttpContext.Request.Method,
            context.HttpContext.Request.Path,
            clientIp,
            context.HttpContext.TraceIdentifier);

        var retryAfterSeconds = context.Lease.TryGetMetadata(MetadataName.RetryAfter, out var retryAfter)
            ? Math.Max(1, (int)Math.Ceiling(retryAfter.TotalSeconds))
            : 60;

        context.HttpContext.Response.Headers.RetryAfter = retryAfterSeconds.ToString();
        context.HttpContext.Response.ContentType = "application/problem+json";

        var problem = new ProblemDetails
        {
            Type = "https://httpstatuses.com/429",
            Title = "Too Many Requests",
            Status = StatusCodes.Status429TooManyRequests,
            Detail = $"Too many requests. Please wait {retryAfterSeconds} seconds and try again.",
            Instance = context.HttpContext.Request.Path
        };
        problem.Extensions["traceId"] = context.HttpContext.TraceIdentifier;
        problem.Extensions["code"] = "RATE_LIMIT_EXCEEDED";
        problem.Extensions["message"] = problem.Detail;

        await context.HttpContext.Response.WriteAsync(
            JsonSerializer.Serialize(problem, new JsonSerializerOptions { PropertyNamingPolicy = JsonNamingPolicy.CamelCase }),
            cancellationToken);
    };
});

builder.Services.AddAuthentication(JwtBearerDefaults.AuthenticationScheme)
    .AddJwtBearer(options =>
    {
        options.TokenValidationParameters = new TokenValidationParameters
        {
            ValidateIssuer = true,
            ValidateAudience = true,
            ValidateLifetime = true,
            ValidateIssuerSigningKey = true,
            ValidIssuer = jwtIssuer,
            ValidAudience = jwtAudience,
            IssuerSigningKey = new SymmetricSecurityKey(Encoding.UTF8.GetBytes(effectiveJwtKey))
        };
    });

builder.Services.AddAuthorization(options =>
{
    options.AddPolicy(AuthPolicies.AdminOnly, policy => policy.RequireRole("Admin"));
    options.AddPolicy(AuthPolicies.LandlordOnly, policy => policy.RequireRole("Landlord"));
    options.AddPolicy(AuthPolicies.TenantOnly, policy => policy.RequireRole("Tenant"));
    options.AddPolicy(AuthPolicies.LandlordOrAdmin, policy => policy.RequireRole("Landlord", "Admin"));
    options.AddPolicy(AuthPolicies.TenantOrLandlord, policy => policy.RequireRole("Tenant", "Landlord"));
    options.AddPolicy(AuthPolicies.AnyAuthenticated, policy => policy.RequireAuthenticatedUser());
});

builder.Services.AddCors(options =>
{
    options.AddPolicy("FrontendCors", policy =>
    {
        policy.WithOrigins(allowedOrigins)
              .AllowAnyMethod()
              .AllowAnyHeader()
              .AllowCredentials();
    });
});

builder.Services.AddEndpointsApiExplorer();
builder.Services.AddSwaggerGen(c =>
{
    c.SwaggerDoc("v1", new OpenApiInfo { Title = "Property Rental API", Version = "v1" });
    c.AddSecurityDefinition("Bearer", new OpenApiSecurityScheme
    {
        Name = "Authorization",
        Type = SecuritySchemeType.Http,
        Scheme = "Bearer",
        BearerFormat = "JWT",
        In = ParameterLocation.Header,
        Description = "Paste your JWT token here (without 'Bearer ' prefix)."
    });
    c.AddSecurityRequirement(new OpenApiSecurityRequirement
    {
        {
            new OpenApiSecurityScheme
            {
                Reference = new OpenApiReference { Type = ReferenceType.SecurityScheme, Id = "Bearer" }
            },
            Array.Empty<string>()
        }
    });
});

var app = builder.Build();

if (usingEphemeralDevKey)
{
    app.Logger.LogWarning(
        "Jwt:Key is not set in configuration; generated a temporary Development signing key. " +
        "Set a persistent key via: dotnet user-secrets set \"Jwt:Key\" \"<32+-char-secret>\"");
}

app.UseCors("FrontendCors");
app.UseExceptionHandler();

if (app.Environment.IsDevelopment())
{
    app.UseSwagger();
    app.UseSwaggerUI();
}

app.UseHttpsRedirection();
app.UseRateLimiter();

app.UseAuthentication();
app.UseMiddleware<BanCheckMiddleware>();
app.UseAuthorization();

app.MapControllers().RequireRateLimiting(RateLimitPolicies.GlobalApi);

app.Run();

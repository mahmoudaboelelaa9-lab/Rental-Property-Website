using System.Text;
using System.Text.Json.Serialization;
using Microsoft.AspNetCore.Authentication.JwtBearer;
using Microsoft.Data.SqlClient;
using Microsoft.EntityFrameworkCore;
using Microsoft.IdentityModel.Tokens;
using Microsoft.OpenApi.Models;
using Rental_Property_website.Data;
using Rental_Property_website.Extensions;
using Rental_Property_website.Middleware;

var builder = WebApplication.CreateBuilder(args);

builder.Services.AddControllers()
    .AddJsonOptions(options =>
    {
        options.JsonSerializerOptions.ReferenceHandler = ReferenceHandler.IgnoreCycles;
    });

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

var jwtKey = builder.Configuration["Jwt:Key"]
    ?? "PropertyRental_SuperSecret_DevKey_2026_ChangeInProd!";
var jwtIssuer = builder.Configuration["Jwt:Issuer"] ?? "RentalPropertyAPI";
var jwtAudience = builder.Configuration["Jwt:Audience"] ?? "RentalPropertyClient";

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
            IssuerSigningKey = new SymmetricSecurityKey(Encoding.UTF8.GetBytes(jwtKey))
        };
    });

builder.Services.AddAuthorization();

builder.Services.AddCors(options =>
{
    options.AddPolicy("AllowAll", policy =>
    {
        policy.AllowAnyOrigin()
              .AllowAnyMethod()
              .AllowAnyHeader();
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

app.UseCors("AllowAll");
app.UseMiddleware<ExceptionHandlingMiddleware>();

if (app.Environment.IsDevelopment())
{
    app.UseSwagger();
    app.UseSwaggerUI();
}

app.UseHttpsRedirection();

app.UseAuthentication();
app.UseMiddleware<BanCheckMiddleware>();
app.UseAuthorization();

app.MapControllers();

app.Run();

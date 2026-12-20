# Rental Property Management Platform — Full Engineering Plan (Backend & Frontend)

- **Tech Stack:** ASP.NET Core Web API (C# + Entity Framework Core) · React + TypeScript · SQL Server (finalized database assumed ready)
- **Team Size:** 4 Members (`Member 1`, `Member 2`, `Member 3`, `Member 4`)
- **Scope Boundary:** Strictly aligned to the 25 finalized EER entities (`Users`, `Admin`, `Landlord`, `Tenant`, `Rental_Property`, `Amenity`, `Property_Amenity`, `Property_Viewing`, `Rental_Application`, `Lease_Contract`, `Lease_Occupant`, `Invoices`, `Rent_Payment`, `Complaint`, `Penalty`, `Inspection_Report`, `Damage_Record`, `Maintenance_Request`, `Service_Package`, `Service_Order`, `Order_Item`, `Expenses`, `Property_Review`, `Landlord_Review`, `Tenant_Review`). All removed entities and their features are excluded.
- **EF Core-First Architecture:** All business validations, multi-step transactions, computed projections, and reporting queries live cleanly in **ASP.NET Core Services using EF Core**. The initial database contains the 25 EER tables and **3 existing rating views** queried by working controllers (`vw_Rental_Property_Ratings`, `vw_Landlord_Ratings`, `vw_Tenant_Ratings`), while the **5 required Stored Procedures** (3 Simple + 2 Complex) mandated by `DB_Project.pdf` are authored and deployed through **EF Core Migrations** as required Backend deliverables.

---

## 1. System Scope & Core Business Rules

### 1.1 Supported User Roles
| Role | Access Entry | Core Scope |
|---|---|---|
| **Public (Unauthenticated)** | Landing & Browse pages | Search available properties, view property details/amenities/reviews, register as Tenant, log in |
| **Tenant** | Self sign-up + Login | Browse properties, schedule viewings, apply/withdraw applications, view leases & manage co-occupants, view & pay invoices, report/track maintenance, view move-out inspection settlements, submit property & landlord reviews, browse service catalog (read-only), file complaints, view own penalties/ban status |
| **Landlord** | Login (created by Admin or OTP sign-up) | Manage properties & amenities, manage viewings, approve/reject rental applications, view current/past tenants & co-occupants, track rent payments & overdue balances, manage & resolve maintenance requests (internal service order or external repair into Expenses), manage move-out inspections & deposit settlements, place service orders from catalog, manage Landlord expenses & financial summary, view reviews & rate tenants, file complaints |
| **Admin** | Login (seeded Admin; creates other Admins & Landlords via app) | Manage users & account statuses, create Admin & Landlord accounts, moderate/approve/reject/force-delist property listings, manage standardized amenities, browse & update platform leases, audit invoices & payment statuses (including marking payments `Refunded`), increase/decrease Tenant invoices, manage complaints, impose direct or complaint-based penalties on Tenants or Landlords, issue & lift temporary/permanent Bans, manage service packages, view all Managerial & Detailed GUI reports |

### 1.2 Non-Negotiable Business Rules Enforced in Backend & Frontend
1. **Direct or Complaint-Based Penalties:** Admins can penalize either a Tenant or a Landlord with **or without** an associated complaint.
2. **Ban as a Penalty (Strict Ban-Requires-Penalty Rule):** Admins can ban a Tenant or a Landlord (temporary with `Ban_End_At` or permanent) **only if that user already has at least one existing non-ban `Penalty` record** (`Type != "Ban"`). Admins can never be banned. `Users` stores only the 3 active ban state flags (`Is_Banned`, `Ban_End_At`, `Is_Permanent_Ban`) — `Account_Status` has been removed and status (`Active` vs `Banned` / `Permanently Banned`) is derived strictly from those 3 columns using UTC (`DateTime.UtcNow` / `SYSUTCDATETIME()`), while ban metadata and history (`Reason`, `Issued_At` UTC, `Ban_End_At`, `Is_Permanent_Ban`, `Ban_Status`) live strictly in `Penalty` (`Admin_ID`, `Ban_Start_At`, `Ban_Lifted_At`, and `Ban_Lifted_By` were removed; acting Admin IDs and lift timestamps are recorded via structured `ILogger<T>` logging). Active bans block login and API calls, and expired temporary bans automatically lift both on-demand (at login / middleware) and via a scheduled background service.
3. **Tenant Invoice Increase / Decrease:** Admins can increase (surcharge/fee) or decrease (discount/correction) any non-cancelled Tenant invoice amount with a mandatory reason, preserving the original amount, net adjustment, recalculated invoice status, and `Penalty` audit trail.
4. **Strict Separation of Invoices vs. Expenses:**
   - **Invoices are strictly for Tenants only.** No Landlord invoice UI, DTO, or endpoint exists. Landlord financial penalties never touch invoices—they are recorded as Landlord expenses.
   - **Expenses are strictly for Landlords only.** No Tenant expense UI, DTO, or endpoint exists.
5. **Maintenance-to-Expenses Integration:** The Maintenance Service resolves maintenance requests either internally (via a Landlord `Service_Order`) or externally (direct repair cost) and records the resulting cost directly into `Expenses` for the property's Landlord.
6. **Zero Direct Database Access:** Every operational, administrative, and reporting action is executed through the ASP.NET Core API and React GUI.
7. **Human-Readable Operation-Oriented GUI:** Screens, tables, cards, and form dropdowns always display meaningful Names, Addresses, Titles, and Dates rather than raw database IDs. Navigation menus are grouped by user operations rather than table names.

---

## 2. Backend Architecture (ASP.NET Core Web API + C# + EF Core)

### 2.1 Solution & Project Structure (`Rental_Property_website`)
```text
Rental_Property_website/
├── Controllers/              # Thin HTTP endpoints grouped by module (no business logic)
├── Services/
│   ├── Interfaces/           # I<Module>Service contracts
│   └── Implementations/      # Core business logic, EF Core transactions, LINQ projections & 5 SP calls
├── Data/
│   └── AppDbContext.cs       # EF Core context mapped to the 25 EER tables + 3 active rating views
├── Migrations/               # EF Core Migrations: no-op baseline + 5 SP migrations (3 Simple + 2 Complex)
├── Models/                   # EF Core entity classes (never returned directly from API)
├── DTOs/
│   ├── Common/               # PagedResult<T>, ApiError, LookupItemDto
│   └── <Module>/             # Request & Response record DTOs per module
├── Validators/               # FluentValidation validators auto-invoked on requests
├── Security/
│   ├── TokenService.cs       # JWT generation & PasswordHasher<User> (PBKDF2-HMAC-SHA512, 100k iter)
│   ├── TokenRevocationStore.cs # Logout token blacklist (IMemoryCache with expiry = token TTL)
│   └── AuthPolicies.cs       # AdminOnly, LandlordOnly, TenantOnly, LandlordOrAdmin, TenantOrLandlord
├── Middleware/
│   ├── ExceptionHandlingMiddleware.cs  # Maps domain & DB errors (50xxx) -> RFC 7807 ProblemDetails
│   └── BanCheckMiddleware.cs           # Real-time EF Core Ban enforcement (Is_Banned, Is_Permanent_Ban, Ban_End_At)
├── BackgroundJobs/
│   ├── BanExpiryBackgroundService.cs       # Periodic EF Core cleanup of elapsed temporary bans
│   └── LeaseLifecycleBackgroundService.cs  # Daily lease expiry, monthly rent generation & overdue marking
└── Program.cs                # DI registration, JWT auth, CORS, Swagger, middleware pipeline
```

### 2.2 Cross-Cutting Backend Standards & EF Core Rules
- **Authentication & Password Security:**
  - Passwords are always hashed using ASP.NET Core `PasswordHasher<User>` (Identity V3 PBKDF2-HMAC-SHA512, 100,000 iterations).
  - **Required Security Cleanup:** Remove the legacy plaintext equality fallback (`if (user.Password == inputPassword) return true;`) in `TokenService.VerifyPassword` so raw stored hashes are strictly rejected on login.
  - JWT Bearer tokens carry `NameIdentifier` (`User_ID`), `Name` (`UserName`), `Email`, `Role` (`Admin` | `Landlord` | `Tenant`), and `fullName`.
  - `POST /api/auth/logout` records the token's `jti` in `TokenRevocationStore` until its natural expiration, immediately invalidating subsequent requests.
- **EF Core Ban & Account Status Enforcement (`BanCheckMiddleware` — On-Demand Auto-Unban):**
  - Runs immediately after `UseAuthentication()` and before `UseAuthorization()`.
  - Reads the caller's live ban flags from `AppDbContext.Users` (`IsBanned`, `IsPermanentBan`, `BanEndAt`) via EF Core (cached per `User_ID` in `IMemoryCache` for 30 seconds and explicitly evicted whenever `BanService` or `UserManagementService` updates that user).
  - **On-Demand Auto-Unban:** If `user.IsBanned && !user.IsPermanentBan && user.BanEndAt <= now`, atomically restores `Users` (`IsBanned = false`, `IsPermanentBan = false`, `BanEndAt = null`), marks the active `Penalty` ban row `BanStatus = "Expired"`, evicts cache, and allows the request to proceed seamlessly.
  - **Permanent Ban (`user.IsBanned && user.IsPermanentBan`):** Short-circuits with HTTP `403 Forbidden`: `{ "code": "USER_BANNED_PERMANENT", "reason": "<latest active Penalty.Reason>", "isPermanent": true }`.
  - **Active Temporary Ban (`user.IsBanned && !user.IsPermanentBan && user.BanEndAt > now`):** Short-circuits with HTTP `403 Forbidden`: `{ "code": "USER_BANNED_TEMPORARY", "reason": "<latest active Penalty.Reason>", "banEndAt": "...", "isPermanent": false }`.
- **EF Core Transactions, Validations & Stored Procedures:**
  - **3 Active Rating Views** (`vw_Rental_Property_Ratings`, `vw_Landlord_Ratings`, `vw_Tenant_Ratings`) remain mapped on `AppDbContext` for existing controllers and rating summaries.
  - **All multi-table mutations outside the 2 Complex SPs, validations, and read aggregations** are implemented directly in C# Services using EF Core `Database.BeginTransactionAsync()` and LINQ projections (`.Select()`, `.Include()`, `.GroupBy()`, `Sum()`, `Average()`, `Count()`).
  - **Shared Invoice Creation Invariant:** Whenever any C# Service creates a new `Invoice` entity (monthly rent, security deposit, penalty surcharge, or inspection settlement), it **must** explicitly initialize `OriginalAmount = AmountToPay` and `AdjustmentTotal = 0m`.

### 2.3 Stored Procedures via EF Core Migrations (Required Backend Deliverable)
To satisfy the `DB_Project.pdf` requirement of **at least 5 Stored Procedures (3 Simple + 2 Complex)** without cluttering the initial database rebuild script, all 5 Stored Procedures are authored and deployed cleanly through **EF Core Migrations**:

- **Zero-Conflict Baseline & Migration Workflow:**
  1. **Baseline Migration (Member 1 — Day 1):** Create one empty baseline migration (`dotnet ef migrations add InitialBaseline --ignore-changes` or `Add-Migration InitialBaseline` with empty `Up()` and `Down()` methods) and run `dotnet ef database update` (`Update-Database`) so EF Core records `__EFMigrationsHistory` against the existing 25 EER tables **without** attempting to recreate any table.
  2. **Dedicated Empty Migration Per Stored Procedure:** Each responsible member creates a dedicated custom migration (e.g., `dotnet ef migrations add AddSpPropertySearch` / `Add-Migration AddSpPropertySearch`) whose `Up(MigrationBuilder migrationBuilder)` executes `migrationBuilder.Sql(...)` with `CREATE OR ALTER PROCEDURE [dbo].[sp_...] ...` and whose `Down(MigrationBuilder migrationBuilder)` executes `migrationBuilder.Sql("DROP PROCEDURE IF EXISTS [dbo].[sp_...];")`—touching **no** table definitions.
  3. **Deployment & Invocation:** Running `dotnet ef database update` (or `Update-Database`) deploys all 5 SPs cleanly to SQL Server (local or MonsterASP.NET). Backend Services invoke them via EF Core (`Database.SqlQuery<T>(...)` / `FromSqlInterpolated(...)` for read SPs and `Database.ExecuteSqlRawAsync(...)` / `ExecuteSqlInterpolatedAsync(...)` with `SqlParameter` OUTPUT parameters for transactional SPs).

| # | Migration Name | Stored Procedure | Complexity | Owner | Inputs → Outputs / Core Behavior |
|---|---|---|---|---|---|
| 1 | `AddSpPropertySearch` | `sp_Property_Search` | **Simple** | Member 2 | `@District`, `@MinPrice`, `@MaxPrice`, `@MinRooms`, `@AmenityIDs` → Validates `@MinPrice <= @MaxPrice` (`50059`), returns `Available` properties joined with Landlord name & aggregated `Property_Review` ratings, ordered by rating desc / price asc |
| 2 | `AddSpTenantGetInvoices` | `sp_Tenant_GetInvoices` | **Simple** | Member 3 | `@Tenant_ID`, `@Status`, `@Type` → Returns Tenant-only invoices with Property Address, Landlord Name, `OriginalAmount`, `AdjustmentTotal`, `AmountToPay`, `PaidAmount`, non-negative `BalanceDue`, and `AdjustmentNotes` |
| 3 | `AddSpLandlordGetFinancialSummary` | `sp_Landlord_GetFinancialSummary` | **Simple** | Member 4 | `@Landlord_ID`, `@From_Date`, `@To_Date` → Validates date range (`50058`), uses UTC `CONVERT(DATE, GETUTCDATE())`, returns PascalCase DTO aliases `TotalRentCollected`, `TotalOverdueBalance`, `TotalExpenses`, and `NetIncome` |
| 4 | `AddSpApplicationApprove` | `sp_Application_Approve` | **Complex** | Member 3 | `@Landlord_ID`, `@Application_ID`, `@Start_Date`, `@End_Date`, `@Security_Deposit`, `@Terms_And_Conditions`, `@Lease_ID OUTPUT` → Nested-tran-safe atomic transaction using UTC `GETUTCDATE()`: validates Landlord/Pending/Available → approves application → auto-rejects competing pending apps → cancels scheduled viewings → creates `Active` `Lease_Contract` → marks property `Rented` → generates initial `Security Deposit` (if > 0) & `Monthly Rent` `Invoices` |
| 5 | `AddSpMaintenanceRecordCost` | `sp_Maintenance_RecordCost` | **Complex** | Member 4 | `@Req_ID`, `@Amount`, `@Description`, `@Order_ID`, `@Resolution_Method`, `@Mark_Resolved`, `@Expense_ID OUTPUT` → Nested-tran-safe atomic transaction using UTC `SYSUTCDATETIME()` and `INNER JOIN`s (`Lease_ID` is `NOT NULL`): resolves property's `Landlord_ID` via `Lease_Contract -> Rental_Application -> Rental_Property` → links optional `Service_Order` → inserts/updates Landlord `Expenses` (`Maintenance` or `Service Order`) → updates `Maintenance_Request` (`Actual_Cost`, `Resolution_Method`, `Status = Resolved`, `Resolved_Date`) |
| 6 | `AddSpInspectionFinalizeDeposit` | `sp_Inspection_FinalizeDeposit` | **Operational SP** | Member 4 | `@Report_ID`, `@Landlord_ID`, `@Due_Days = 7` → Nested-tran-safe atomic transaction using UTC `GETUTCDATE()`: sums `Damage_Record.Cost` vs `Security_Deposit`, creates `Inspection Settlement` Tenant `Invoice` when shortfall > 0, stamps `Inspection_Report.Invoice_ID`, returns settlement breakdown (`ReportId`, `LeaseId`, `SecurityDeposit`, `TotalDamages`, `DepositToReturnToTenant`, `BalanceBilledToTenant`, `SettlementInvoiceId`) |
| 7 | `AddFlaggedPropertiesViewAndRefreshBansSp` | `sp_Refresh_Expired_Bans` + `vw_Property_Complaint_Count` | **Operational SP & View** | Member 1 / 2 | `@Silent = 1` → Uses UTC `CAST(SYSUTCDATETIME() AS DATETIME2(0))` and nested-tran guard to auto-expire elapsed temporary bans in `Users` & `Penalty`; `vw_Property_Complaint_Count` aggregates `TotalComplaints`, `OpenComplaints`, and `LatestComplaintAt` per property |
| 8 | `SyncProgrammabilityUtcAndViews` | All 7 SPs + All 4 Views (`vw_*_Ratings` & `vw_Property_Complaint_Count`) | **Idempotent Sync** | Team | Synchronizes UTC timestamps (`GETUTCDATE()` / `SYSUTCDATETIME()`), nested-tran safety, `COALESCE`/`@MinPrice` hardening, and idempotent `CREATE OR ALTER VIEW` definitions for all 4 views & 7 SPs |
| 9 | `RefactorMaintenanceRequestAndPenaltySchema` (`20261220035559`) | `Maintenance_Request` & `Penalty` Schema + `sp_Maintenance_RecordCost`, `sp_Refresh_Expired_Bans`, `TR_Maintenance_Request_Validate`, `TR_Penalty_Validate` | **Schema Refactor** | Team | Drops `Maintenance_Request.Tenant_ID` & alters `Lease_ID` to `INT NOT NULL` (with pre-flight `THROW 50001` guard), drops `Penalty.{Ban_Lifted_By, Ban_Lifted_At, Admin_ID, Ban_Start_At}`, and re-applies SPs & triggers (standalone SSMS script: `Rental_Property_website/Database/Migrate_Maintenance_And_Penalty_Schema.sql`) |
| 10 | `RemoveUserAccountStatus` (`20261220042440`) | `Users.Account_Status` Removal + `IX_Users_Banned` + `sp_Refresh_Expired_Bans` + `TR_Users_Validate` | **Schema Refactor** | Team | Dynamically drops constraints/indexes/stats & `Users.Account_Status`, updates filtered `IX_Users_Banned` to `([Is_Banned], [Is_Permanent_Ban], [Ban_End_At]) WHERE ([Is_Banned] = 1)`, updates `sp_Refresh_Expired_Bans` (UTC), and applies `TR_Users_Validate` (standalone SSMS script: `Rental_Property_website/Database/Drop_Users_Account_Status.sql`) |
- **Error Handling & Validation:**
  - Every request DTO has a FluentValidation validator returning HTTP `400 Bad Request` with field-level errors.
  - `ExceptionHandlingMiddleware` catches `KeyNotFoundException` (`404`), `UnauthorizedAccessException` (`403`), `InvalidOperationException` / domain exceptions (`400` or `409`), and SQL Server `SqlException` business errors `50051–50066` from the retained SPs (`400`/`409` with clean ProblemDetails messages).
- **Pagination & Human-Readable Lookup Contract:**
  - List endpoints accept `?page=1&pageSize=20&sortBy=&sortDir=asc|desc` and return `PagedResult<T>` (strict `MaxPageSize = 100` enforced via `PaginationParams`).
  - Every response DTO includes human-readable display fields (`tenantName`, `landlordName`, `propertyAddress`, `district`, `packageTitle`, etc.) so the Frontend never displays raw IDs.

### 2.4 Mandatory Senior ASP.NET Core Production-Grade Backend Standards
Every backend controller, service, middleware, and configuration must strictly uphold these 5 production standards:
1. **Security & Authorization:**
   - **Prevent IDOR (Resource-Based Authorization):** Never rely solely on `[Authorize]` or role attributes; verify resource ownership against `ClaimTypes.NameIdentifier` before reading, updating, or deleting user-owned entities (`403 Forbidden` / `404 Not Found`).
   - **Rate Limiting:** Enforce ASP.NET Core Rate Limiting (`AddRateLimiter` / `[EnableRateLimiting]` via `RateLimitPolicies`) on Login, Register, Verify-OTP, Resend-OTP, and Password Change endpoints (`429 Too Many Requests` RFC 7807 ProblemDetails).
   - **Secrets & CORS:** Bind `JwtOptions`, `EmailSettingsOptions`, and `CorsOptions` via `IOptions<T>` from User Secrets / environment variables (never hardcode secrets in code or `appsettings.json`). Restrict CORS explicitly to configured frontend origins (`Cors:AllowedOrigins`).
   - **Secure File Uploads:** Validate strict file sizes and magic-byte signatures, randomize stored filenames with `Guid`, and abstract storage behind `IFileStorageService`.
2. **Database & EF Core Performance:**
   - **Mandatory Pagination:** Never return unbounded table scans; enforce `PaginationParams` (`MaxPageSize = 100`) and `PagedResult<T>` metadata on collection endpoints.
   - **Read Optimization:** Use `.AsNoTracking()` on read queries, project directly into DTOs with `.Select(...)`, and avoid N+1 query loops.
   - **Indexing, Triggers & Delete Behavior:** Maintain explicit indexes on filtered/sorted columns, `OnDelete(...)` rules preventing SQL Server multiple cascade paths, `HasTrigger(...)` on all triggered tables (`Users`, `Penalty`, `Invoices`, `Maintenance_Request`, `Expenses`, etc.), and on-demand per-request connections (`Pooling = false`, `ConnectTimeout = 30`, `ConnectRetryCount = 3`, `ConnectRetryInterval = 5`, `CommandTimeout(60)`).
   - **Transactions & Concurrency:** Wrap multi-step financial/state mutations in `IDbContextTransaction` or transactional Stored Procedures (`UPDLOCK, HOLDLOCK`) and guard concurrent updates.
3. **Error Handling & Observability:**
   - **Global Exception Handling:** Use centralized `IExceptionHandler` (`GlobalExceptionHandler`) returning RFC 7807 `ProblemDetails` (`application/problem+json`, mapping SQL `50xxx`/`51xxx` errors to `400`/`403`/`404`/`409`) without controller `try/catch` clutter or leaking raw exceptions/SQL internals.
   - **Structured Logging:** Use `ILogger<T>` with structured message templates and `TraceId` (never `Console.WriteLine`).
4. **Architecture, Validation & Time:**
   - **Thin Controllers & Real Validation:** Delegate all business rules to `Services/` and validate DTOs + cross-field rules using `FluentValidation` (`FluentValidationActionFilter` returning RFC 7807 `ValidationProblemDetails`).
   - **UTC Time Everywhere:** Use `DateTime.UtcNow` / `DateTimeOffset.UtcNow` for storage, comparisons, OTPs, token expiry, and timestamps (converting to Egypt local date/time only when displaying or matching SQL `DATE` columns via `AppClock`).
   - **Consistent HTTP Contracts:** Return accurate status codes (`200`, `201`, `204`, `400`, `401`, `403`, `404`, `409`, `429`, `503`).
5. **.NET Resilience & Resource Management:**
   - **CancellationToken Propagation:** Accept `CancellationToken` in controller actions and propagate through **100%** of service methods, EF Core queries, `BanCheckMiddleware`, and `IEmailService.SendOtpEmailAsync`.
   - **Offload Slow Work & DI Hygiene:** Offload non-blocking operational notifications via bounded `Channel<T>` (`IBackgroundNotificationQueue` + `BackgroundNotificationWorker`), run scheduled lifecycles in `ViewingLifecycleBackgroundService`, `BanExpiryBackgroundService`, and `LeaseLifecycleBackgroundService` resolving scoped `AppDbContext` via `IServiceScopeFactory.CreateAsyncScope()`, and use `IHttpClientFactory` instead of `new HttpClient()`.
6. **Verified SQL Server Index Inventory & Part 5 Hardening Summary:**
   - **Active DB Indexes (`AppDbContext.cs`):** `UQ_Users_Email`, `UQ_Users_UserName`, filtered `IX_Users_Banned` (`Is_Banned`, `Is_Permanent_Ban`, `Ban_End_At` WHERE `Is_Banned = 1`), `UQ_Amenity_Name`, `UQ_Expenses_MaintReq`, `UQ_Expenses_Order`, `UQ_Expenses_Penalty`, `IX_Expenses_Landlord` (`Landlord_ID`, `Expense_Date`), `UQ_Inspection_Report_Invoice`, `UQ_Inspection_Report_Lease`, `UQ_Lease_Contract_Application`, `UQ_Maintenance_Request_Damage`, `IX_Maintenance_Request_Lease` (`Lease_ID NOT NULL`), `IX_Penalty_Invoice`, `IX_Penalty_Tenant`, `IX_Penalty_Landlord`, `UQ_Rent_Payment_TxRef`, `UQ_Service_Order_MaintReq` (`IX_Penalty_Admin` removed with `Penalty.Admin_ID`).
   - **Recommended Production Performance Indexes (Non-Breaking DB Tuning Notes):** Filtered/sorted composite indexes on `Rental_Property (Status, District, Price)`, `Invoices (Lease_ID, Status, Due_Date)`, `Rental_Application (Property_ID, Status)`, `Complaint (Lease_ID, Status, Created_At)`, and `Rent_Payment (Invoice_ID, Status, Payment_Date)` for high-volume search and reporting workloads.
   - **Explicit Delete & Concurrency Guards:** All FK relationships in `AppDbContext.cs` declare explicit `OnDelete` behavior (`ClientSetNull` on nullable/cross-aggregate FKs; `Cascade` solely on `Damage_Record -> Inspection_Report` and `Lease_Occupant -> Lease_Contract`), while financial/state-critical mutations acquire SQL `UPDLOCK, HOLDLOCK` row locks inside `IDbContextTransaction`.

---

## 3. Frontend Architecture (React + TypeScript)

### 3.1 Modular Role-Based Architecture + CSS Modules (`frontend`)
All frontend modules follow a strict role-based `src/pages/` architecture with co-located `*.module.css` files and shared Light/Dark CSS custom properties loaded cleanly before component modules in `main.tsx`:
```text
frontend/
├── src/
│   ├── styles.css            # Global CSS reset (:where(button)), Light & Dark tokens, layout & status rules
│   ├── index.css             # Semantic design tokens (skeleton, chart, spacing, typography)
│   ├── App.css               # Global .container (1400px), .statsRow, .contentGrid utilities
│   ├── assets/
│   ├── components/
│   │   ├── layout/           # Layout.tsx + Layout.module.css (max-width 1400px shell)
│   │   ├── banner/           # SubBanner.tsx + SubBanner.module.css (title, icon, actions, back link)
│   │   ├── card/             # StatCard.tsx, ChartCard.tsx (+ *.module.css)
│   │   ├── section/          # QuickInfoSection.tsx & LongSection.tsx (+ *.module.css)
│   │   ├── modal/            # BaseModal.tsx & ConfirmModal.tsx (+ *.module.css)
│   │   ├── skeleton/         # Skeleton, TableSkeleton, DetailPageSkeleton, CardGridSkeleton, ChartSkeleton, FormSkeleton, InlineSpinner
│   │   └── common/           # PageSeo, Pagination, EmptyState, ErrorState, ErrorBoundary, ToastContainer, DataTable
│   ├── constants/            # env, routes, pagination, statuses, validation, chartColors
│   ├── contexts/             # AuthContext.tsx, BanBannerContext.tsx, ThemeContext.tsx, ToastContext.tsx
│   ├── hooks/                # queryClient.ts, queryKeys.ts, useAuthQuery.ts, useToast.ts
│   ├── pages/                # Role-based domain folders (every page paired with co-located *.module.css; ZERO features/ or pages/user/)
│   │   ├── landing/          # BrowsePropertiesPage, PropertyDetailsPage (+ components/)
│   │   ├── auth/             # LoginPage, RegisterPage (Gmail OTP), BannedAccountPage
│   │   ├── admin/            # amenities/, bans/, complaints/, invoices/, maintenance/, penalties/, properties/, reports/, services/, users/, viewings/
│   │   ├── landlord/         # applications/, expenses/, finances/, inspections/, maintenance/, payments/, properties/, reviews/, services/, tenants/, viewings/
│   │   ├── tenant/           # applications/, inspections/, invoices/, maintenance/, reviews/, services/, viewings/
│   │   └── shared/           # profile/ (ProfilePage, ChangePasswordPage), leases/, complaints/, ForbiddenPage, NotFoundPage
│   ├── schemas/              # Zod validation schemas & unit tests grouped by domain
│   ├── services/
│   │   └── apis/
│   │       ├── client.ts     # Central Axios client with JWT & ProblemDetails error interceptors
│   │       ├── admin/        # Admin-scoped API modules
│   │       ├── landlord/     # Landlord-scoped API modules
│   │       ├── tenant/       # Tenant-scoped API modules
│   │       └── shared/       # Auth, User, Property, Amenity, Viewing, Application, Lease, Billing, Governance, Marketplace APIs
│   ├── types/
│   │   ├── dtos/             # Feature & domain DTOs
│   │   └── responses/        # GenericAPIResponse.ts, PagedResponse.ts, ProblemDetails.ts
│   ├── utils/                # ErrorHandling.ts, Formatter.ts, csvExport.ts, errorMonitoring.ts, validation.ts
│   ├── layouts/              # Role Sidebar Shells (PublicLayout, TenantLayout, LandlordLayout, AdminLayout)
│   └── routes/               # AppRoutes.tsx, ProtectedRoute.tsx, LazyRoute.tsx, {public,tenant,landlord,admin}Routes.tsx
```
**Component & Styling Conventions:**
- Separate list, detail, create, and edit views inside `pages/<role>/<feature>/`, each paired with a co-located `*.module.css`.
- Compose pages with `<Layout>`, `<PageSeo>`, `<SubBanner>`, `.container` (`max-width: 1400px`), `.statsRow` (`repeat(auto-fit, minmax(250px, 1fr))`) + `<StatCard>`, `.contentGrid` (`1fr 350px`) + `<LongSection>` + `<QuickInfoSection>`, `<Pagination>`, and `<ConfirmModal>`.
- Responsive breakpoints `@media (max-width: 1024px)` and `@media (max-width: 768px)` in `*.module.css`.

### 3.2 Operation-Oriented Navigation Design (Per Role)
Menus are organized strictly around **what users do**, never around database table names:
- **Public Sidebar / Topbar:** `Explore Properties` · `Sign In` · `Create Account`
- **Tenant Sidebar:** `Explore Properties` · `My Viewings` · `My Applications` · `My Leases & Occupants` · `Pay Rent & Invoices` · `Report & Track Maintenance` · `Move-Out Settlements` · `Browse Service Catalog` · `My Complaints & Penalties` · `Account & Password`
- **Landlord Sidebar:** `My Properties` · `Viewing Requests` · `Tenant Applications` · `My Tenants & Leases` · `Rent Payments & Overdue` · `Maintenance Requests` · `Move-Out Inspections` · `Service Marketplace & Orders` · `Property Expenses` · `Financial Reports` · `Reviews & Tenant Ratings` · `Complaints & Penalties` · `Account & Password`
- **Admin Sidebar:** `Executive Dashboard` (Managerial Reports) · `Detailed Reports` · `User Accounts` · `Property Moderation` · `Standard Amenities` · `Platform Leases` · `Invoices & Payments` · `Complaints Queue` · `Penalties & Bans` · `Service Catalog` · `Account & Password`

### 3.3 Senior Staff Frontend Engineering Standards & Dedicated Skeleton Loading System (Part 6 Implemented)
Every screen, modal, table, chart, and form across `frontend/src/` enforces the following 8 production standards:
1. **TypeScript Strictness & Automated Tooling:** `strict: true`, `noUnusedLocals`, and `noUnusedParameters` in `tsconfig.app.json`; zero `any`; zero `console.*`; ESLint (`--max-warnings 0` including `react-hooks/exhaustive-deps` & React 19 compiler rules); and Prettier formatting (`format:check`).
2. **Feature Colocation, No God Components & Centralized Constants:** Monolithic pages (`LeaseDetailsPage`, `PropertyDetailsPage`, `AdminPropertiesPage`, `AdminInvoicesAuditPage`, `AdminUsersPage`, `LandlordApplicationsPage`, `LandlordPropertyFormPage`, `LandlordServiceMarketplacePage`, `AdminReports` & `LandlordReports`) are decomposed into single-responsibility hooks and subcomponents. Shared limits, routes, statuses, pagination bounds, chart color CSS variables, and env vars (`import.meta.env`) live in `src/constants/`.
3. **Four UI States & Dedicated Skeleton System (`src/components/skeleton/`):**
   - `Skeleton` / `SkeletonRegion`, `StatCardSkeleton`, `TableSkeleton`, `DetailPageSkeleton`, `CardGridSkeleton`, `ChartSkeleton`, `FormSkeleton`, and `InlineSpinner` (reserved strictly for inline button pending states).
   - Every skeleton region uses `role="status" aria-busy="true"` + `.sr-only` loading announcement + `aria-hidden="true"` shimmer blocks and respects `@media (prefers-reduced-motion: reduce)`. Zero raw `"Loading..."` placeholders or generic page spinners remain.
   - Paired with intentional `<EmptyState />`, RFC 7807 `<ErrorState onRetry />`, and `<ToastContainer />` (`useToast()`) notifications.
4. **Server State (TanStack Query), Single API Client & RHF + Zod Forms:**
   - `@tanstack/react-query` (`src/hooks/queryClient.ts`, `src/hooks/queryKeys.ts`, `useAuthQuery`) replaces manual `useEffect` fetching with request `AbortSignal` cancellation, caching (`staleTime`), background refresh awareness (`isPending` vs `isFetching`), and mutation cache invalidation.
   - All HTTP calls route through `services/apis/client.ts`. All multi-field forms use `react-hook-form` + `@hookform/resolvers/zod` (`src/schemas/`).
5. **Token-Driven Design System, Mobile-First Responsiveness & a11y:**
   - CSS custom properties in `src/index.css` & `src/styles.css` power both Light and Dark themes (zero arbitrary hardcoded hex colors in TSX or CSS Modules).
   - Accessible `<BaseModal>` (Escape-to-close, backdrop click guard, ARIA dialog semantics), semantic `<button type="button|submit">`, `<label htmlFor>`, zero `<div onClick>`, and responsive grids at `375px` / `768px` / `1280px+`.
6. **Code Splitting, Core Web Vitals & Server Pagination:**
   - All routes in `src/routes/{publicRoutes,tenantRoutes,landlordRoutes,adminRoutes}.tsx` are `React.lazy` loaded behind `<LazyRoute>` with route-appropriate Skeleton fallbacks, plus manual Vite chunk splitting (`vite.config.ts`) and server-side `<Pagination>` across all list views.
7. **Frontend Security & Error Monitoring:** Global & route-level `<ErrorBoundary>`, zero `dangerouslySetInnerHTML`, zero secrets in `.env*`/`src/`, strict `userName` read-only lock in `ProfilePage`, and Sentry-ready `src/utils/errorMonitoring.ts`.
8. **Vitest Unit Tests & E2E Readiness:** Automated Vitest + Testing Library suites (`src/schemas/__tests__/`, `src/utils/__tests__/`, `src/components/skeleton/__tests__/`) plus semantic roles and `data-testid` attributes on core flows.

---

## 4. Complete Module-by-Module Breakdown

> **Role Legend:** `P` = Public · `T` = Tenant · `L` = Landlord · `A` = Admin. All non-`P` endpoints require a valid JWT and pass `BanCheckMiddleware`.

---

### Module 0 — Foundation & Shared Infrastructure
- **Backend Components:** `Program.cs` DI & Swagger setup, `AppDbContext` updated with finalized entity columns (`Users`: `IsBanned`, `BanEndAt`, `IsPermanentBan` — without `AccountStatus`; `Penalty`: `Type`, `Amount`, `Reason`, `IssuedAt`, `BanEndAt`, `IsPermanentBan`, `BanStatus` — without `AdminId`, `BanStartAt`, `BanLiftedAt`, `BanLiftedBy`; `Invoices`: adjustment fields; `MaintenanceRequest`: required `LeaseId` & cost fields — without `TenantId`; `Expenses`: landlord/category/penalty fields) + 3 active rating views, EF Core empty `InitialBaseline` migration, `TokenService` (with legacy plaintext fallback removed), `TokenRevocationStore`, `AuthPolicies`, `ExceptionHandlingMiddleware`, `BanCheckMiddleware`, `PagedResult<T>` & shared DTOs.
- **Frontend Components:** `client.ts`, `queryClient.ts`, `AuthContext.tsx`, `ProtectedRoute.tsx`, `BanBannerContext.tsx`, `PublicLayout`, `TenantLayout`, `LandlordLayout`, `AdminLayout`, `AppRoutes.tsx`, `StatusBadge`, `ConfirmDialog`, `FormModal`, `ToastProvider`, `DataTable`, `EntitySelect`, `KpiCard`, `ChartCard`.

---

### Module 1 — Authentication, Profile & Admin User Management

**Backend Services & Required EF Core Logic:**
- `AuthService`:
  - `RegisterAsync`: validates unique username/email and password strength, hashes password via `TokenService.HashPassword`, creates `User` (`IsBanned = false`, `IsPermanentBan = false`, `BanEndAt = null`) + role row atomically via `BeginTransactionAsync`, returns JWT + profile.
  - **`LoginAsync` — Exact 3-Step Login Ban Verification Flow:**
    1. **Step 1 — Verify Credentials FIRST:** Look up `Users` via EF Core LINQ (`.Include(u => u.Admin).Include(u => u.Landlord).Include(u => u.Tenant)`) matching username or email, and verify the password strictly against the stored PBKDF2 hash via `PasswordHasher<User>.VerifyHashedPassword` (no plaintext fallback). If the user does not exist or the password is wrong, immediately return **`401 Unauthorized`** — never reveal ban status before credentials succeed.
    2. **Step 2 — Check Ban Status AFTER Password Succeeds:** Inspect `user.IsBanned`, `user.IsPermanentBan`, and `user.BanEndAt`:
       - **Case A — Permanent Ban (`IsBanned == true && IsPermanentBan == true`):** Block login immediately with **`403 Forbidden`** (`{ code: "USER_BANNED_PERMANENT", reason: "<latest active Penalty ban Reason>", isPermanent: true }`).
       - **Case B — Active Temporary Ban (`IsBanned == true && IsPermanentBan == false && BanEndAt > now`):** Block login immediately with **`403 Forbidden`** (`{ code: "USER_BANNED_TEMPORARY", banEndAt: "<ISO timestamp>", reason: "<latest active Penalty ban Reason>", isPermanent: false }`).
       - **Case C — Expired Temporary Ban (`IsBanned == true && IsPermanentBan == false && BanEndAt <= now`):** Automatically remove the ban inside an EF Core `BeginTransactionAsync()` right before issuing the JWT:
         - Update `Users`: reset `IsBanned = false`, `IsPermanentBan = false`, `BanEndAt = null`.
         - Update the user's active ban row in `Penalty` (`Type == "Ban" && BanStatus == "Active"`): set `BanStatus = "Expired"`.
         - Commit changes, evict auth cache, and **proceed normally to issue the JWT** so the user logs in seamlessly.
    *(2-step login flow: `Users.Account_Status`, `Suspended`, `Deactivated`, and `ACCOUNT_INACTIVE` have been retired; login eligibility is governed solely by `Is_Banned`, `Is_Permanent_Ban`, and `Ban_End_At` UTC.)*
  - `LogoutAsync`: revokes active JWT `jti` in `TokenRevocationStore`.
  - `ChangePasswordAsync`: verifies current password hash, enforces password policy, updates stored hash.
- `ProfileService`:
  - **Required EF Core LINQ Projection:** Queries `Users` directly with `.Select(...)` computing `FullName = u.Fname + " " + u.Lname` and exact `Age` in C# from `DateOfBirth` (no database view required).
  - Updates allowed personal fields (`FName`, `LName`, `UserName`, `Phone`, `Date_Of_Birth`) with uniqueness & DOB range validation.
- `UserManagementService` (Admin):
  - **Required EF Core LINQ Directory Query:** Filters and paginates `Users` by role (`Admin` / `Landlord` / `Tenant`), derived status (`Active` vs `Banned` translated to `IsBanned`, `IsPermanentBan`, `BanEndAt` UTC), and keyword search (name/email/username), also projecting each user's count of prior non-ban penalties for Admin governance actions.
  - Creates new `Admin` or `Landlord` accounts inside `BeginTransactionAsync` with PBKDF2-hashed passwords.
  - `PATCH /api/admin/users/{id}/status` accepts `"Active"` (transactional lift-ban resetting `IsBanned`/`IsPermanentBan`/`BanEndAt` & `Penalty.BanStatus = "Lifted"`, or no-op if already active) and directs `"Banned"` callers to `POST /api/admin/bans` to preserve Ban-Requires-Penalty.

**Backend Controllers & API Endpoints (`AuthController`, `UsersController`):**
| Method | Route | Roles | Summary |
|---|---|---|---|
| `POST` | `/api/auth/register` | P | User registration (with OTP flow); returns JWT + user summary |
| `POST` | `/api/auth/login` | P | 2-step Login: strict PBKDF2 password check → Ban check (Permanent / Active Temporary / Auto-Unban Expired) → JWT |
| `POST` | `/api/auth/logout` | T,L,A | Revokes active JWT token |
| `PUT` | `/api/users/me/password` | T,L,A | Validates old password and stores new PBKDF2 hash |
| `GET` | `/api/users/me` | T,L,A | Returns current user details (FullName, Age, role, live status) via EF Core projection |
| `PUT` | `/api/users/me` | T,L,A | Updates personal info (name, username, phone, date of birth) |
| `GET` | `/api/users` | A | Filter & browse users (`?role=&status=&isBanned=&search=&page=`) with non-ban penalty counts |
| `POST` | `/api/users/admin` | A | Creates a new `Admin` (or `Landlord` via `/api/admin/users`) account with hashed password |
| `PATCH` | `/api/admin/users/{id}/status` | A | Accepts `"Active"` (lifts active ban transactionally) or directs `"Banned"` to `POST /api/admin/bans` (`Account_Status` removed) |

**Frontend Pages & User Flows:**
- `LoginPage` (P): login form; redirects to role home on success; displays clear inline/dedicated banner when `403` returns `USER_BANNED_PERMANENT` (*"Your account is permanently banned"* + reason) or `USER_BANNED_TEMPORARY` (*"Your account is banned until `<Ban_End_At>`"* + reason), and routes to `BannedAccountPage`.
- `RegisterPage` (P): account sign-up form with validation and instant login.
- `ChangePasswordPage` (T,L,A): current + new + confirm password workflow.
- `ProfilePage` (T,L,A): edit personal details and view computed full name/age.
- `BannedAccountPage` (P/T/L): clear explanation screen showing Permanent Ban notice or exact `Ban_End_At` countdown/timestamp, reason (from `Penalty`), and logout button.
- `Admin/UsersDirectoryPage` (A): searchable table showing Full Name, Username, Email, Role badge, Ban status (`Banned` / `Not Banned` — no separate User Status filter or column), Prior Penalty count, and row actions (Ban / Lift Ban shortcut).
- `Admin/CreateUserModal` (A): modal to create a new Admin or Landlord account with role selector.

---

### Module 2 — Property Listings, Amenities & Admin Moderation

**Backend Services & Required EF Core Logic:**
- `PropertyDiscoveryService`:
  - **EF Core SP Migration (`AddSpPropertySearch`):** Member 2 authors the empty EF Core Migration deploying **`sp_Property_Search`** (Simple SP #1) via `migrationBuilder.Sql(...)`.
  - Searches `Available` properties by invoking `sp_Property_Search` via EF Core (`SqlQuery<PropertySearchItemDto>`) with optional `@District`, `@MinPrice`, `@MaxPrice`, `@MinRooms`, and comma-separated `@AmenityIDs`, returning Landlord Name, review count, and average rating.
  - Exposes distinct active districts list via EF Core LINQ (`RentalProperties.Select(p => p.District).Distinct().OrderBy(...)`) for filter dropdowns.
  - Fetches single property details including assigned amenity names, rating stats (`vw_Rental_Property_Ratings`), and recent reviews.
- `LandlordPropertyService`:
  - Adds a new property (forced initial status `Pending Approval`), updates property details (owner-only), toggles availability (`Available` ↔ `Inactive`, blocked if currently `Rented`), and replaces assigned amenities list.
- `PropertyModerationService` (Admin):
  - Lists listings by status (`Pending Approval`, `Available`, `Rented`, `Under Maintenance`, `Inactive`).
  - Approves (`Available`) or rejects (`Inactive`) pending listings and stamps moderating `Admin_ID`.
  - **Flagged Properties Complaint Aggregation:** Lists properties flagged with multiple complaints by querying `dbo.vw_Property_Complaint_Count` (`20261217110500_AddFlaggedPropertiesViewAndRefreshBansSp` + `20261217120000_SyncProgrammabilityUtcAndViews`, with EF Core LINQ fallback) to compute `TotalComplaints`, `OpenComplaints`, and `LatestComplaintAt`, supporting **Force-Delist** (atomically sets `Status = "Inactive"` and auto-cancels upcoming `Scheduled` viewings on that unit).
- `AmenityService`:
  - Public read of all standardized amenities; Admin CRUD (validates unique name, prevents deletion if currently assigned to any property).

**Backend Controllers & API Endpoints (`PropertiesController`, `AmenitiesController`):**
| Method | Route | Roles | Summary |
|---|---|---|---|
| `GET` | `/api/properties` | P,T | Search `Available` properties via **`sp_Property_Search`** (`?district=&minPrice=&maxPrice=&minRooms=&amenityIds=`) |
| `GET` | `/api/properties/districts` | P,T,L,A | Returns distinct district names for UI dropdown filters |
| `GET` | `/api/properties/{id}` | P,T,L,A | Property full details, amenities list, landlord name, rating stats |
| `GET` | `/api/landlord/properties` | L | Lists authenticated Landlord's properties with status & ratings |
| `POST` | `/api/landlord/properties` | L | Adds new property (`Status = Pending Approval`) with initial amenities |
| `PUT` | `/api/landlord/properties/{id}` | L | Updates property details (owner-only) |
| `PATCH` | `/api/landlord/properties/{id}/status` | L | Sets `Available`, `Under Maintenance`, or `Inactive` (blocked if `Pending Approval` or `Rented`) |
| `PUT` | `/api/landlord/properties/{id}/amenities` | L | Assigns/replaces standardized amenities for the property |
| `GET` | `/api/admin/properties` | A | Lists all listings with status/district/landlord filters |
| `GET` | `/api/admin/properties/flagged` | A | Lists properties ranked by total & open complaint counts via `dbo.vw_Property_Complaint_Count` (with EF Core LINQ fallback) |
| `PATCH` | `/api/admin/properties/{id}/approve` | A | Approves pending listing (`Status = Available`, records `Admin_ID`) |
| `PATCH` | `/api/admin/properties/{id}/reject` | A | Rejects pending listing (`Status = Inactive`, records `Admin_ID`) |
| `PATCH` | `/api/admin/properties/{id}/force-delist` | A | Force-delists violating/reported listing (`Inactive`) & cancels upcoming viewings |
| `GET` | `/api/amenities` | P,T,L,A | Lists all standardized amenities |
| `POST` | `/api/admin/amenities` | A | Creates a new standardized amenity |
| `PUT` | `/api/admin/amenities/{id}` | A | Updates amenity name/description |
| `DELETE` | `/api/admin/amenities/{id}` | A | Deletes unused amenity (returns `409` if linked to properties) |

**Frontend Pages & User Flows:**
- `BrowsePropertiesPage` (P,T): card grid with sidebar filters (District dropdown, Price range slider, Rooms, Amenity checkboxes) and sort by rating/price.
- `PropertyDetailsPage` (P,T,L,A): unit specs, Amenity badges, Landlord name & rating, Property reviews list, and role-aware CTAs (`Schedule Viewing` & `Apply to Rent` for Tenants).
- `Landlord/MyPropertiesPage` (L): list of owned units with status pills, quick toggle (`Deactivate` / `Under Maintenance`), and ratings.
- `Landlord/PropertyEditorPage` (L): create/edit form with District input/autocomplete, numeric specs, and Amenity multi-select checkboxes.
- `Admin/ListingModerationPage` (A): tabbed queue (`Pending Approval`, `All Listings`) with side-drawer detail inspection and `Approve` / `Reject` / `Force-Delist` actions.
- `Admin/FlaggedPropertiesPage` (A): table of properties sorted by total/open complaint count with one-click `Force-Delist`.
- `Admin/AmenitiesManagementPage` (A): full CRUD management screen for standardized amenities.

---

### Module 3 — Property Viewings & Three-Way Reviews

**Backend Services & Required EF Core Logic:**
- `ViewingService`:
  - `ScheduleViewingAsync` (Tenant): ensures property is `Available`, viewing date is today or future, no duplicate viewing for `(Tenant, Property, Date)`, and no overlapping `Scheduled` slot at the exact same property/date/time.
  - `CancelViewingAsync` (Tenant or Landlord): allows cancelling `Scheduled` appointments only.
  - `UpdateViewingOutcomeAsync` (Landlord): updates status (`Completed` / `No-Show` / `Cancelled`) and saves `Feedback_Notes`.
- `ReviewService`:
  - **Eligibility enforcement via EF Core LINQ:**
    - Tenant can review a Property (`Property_Review`) or a Landlord (`Landlord_Review`) **only** if the Tenant has (or had) a `Lease_Contract` on that property / with that Landlord.
    - Landlord can review a Tenant (`Tenant_Review`) **only** if that Tenant has (or had) a `Lease_Contract` on one of the Landlord's properties.
  - Rating must be an integer `1–5`; supports upsert (create or update existing review per composite pair).
  - Reads aggregated ratings from the 3 retained rating views (`vw_Rental_Property_Ratings`, `vw_Landlord_Ratings`, `vw_Tenant_Ratings`).

**Backend Controllers & API Endpoints (`ViewingsController`, `ReviewsController`):**
| Method | Route | Roles | Summary |
|---|---|---|---|
| `POST` | `/api/viewings` | T | Schedules a property viewing appointment |
| `GET` | `/api/viewings/mine` | T | Lists Tenant's upcoming & past viewings (with Property Address & Landlord Name) |
| `PATCH` | `/api/viewings/{propertyId}/{viewingDate}/cancel` | T | Cancels Tenant's own `Scheduled` viewing |
| `GET` | `/api/landlord/viewings` | L | Lists viewings scheduled on Landlord's properties (filter by status/property) |
| `PATCH` | `/api/landlord/viewings/{tenantId}/{propertyId}/{viewingDate}` | L | Updates status (`Completed` / `No-Show` / `Cancelled`) & feedback notes |
| `GET` | `/api/properties/{id}/reviews` | P,T,L,A | Lists reviews & average rating for a property |
| `POST` | `/api/reviews/property` | T | Submits or updates Tenant's rating & comment for a rented property |
| `POST` | `/api/reviews/landlord` | T | Submits or updates Tenant's rating & comment for a Landlord |
| `GET` | `/api/landlord/reviews` | L | Reads all Tenant reviews left on Landlord's properties & on the Landlord |
| `POST` | `/api/reviews/tenant` | L | Submits or updates Landlord's rating & behavioral feedback for a Tenant |
| `GET` | `/api/landlord/tenants/{tenantId}/reviews` | L | Views a Tenant's aggregate rating (`vw_Tenant_Ratings`) & past Landlord reviews |

**Frontend Pages & User Flows:**
- `Tenant/ScheduleViewingModal` (T): date/time picker opened from `PropertyDetailsPage`.
- `Tenant/MyViewingsPage` (T): upcoming and historical appointments list with Property Address, Landlord Name, status pill, and `Cancel` button.
- `Landlord/ViewingsSchedulePage` (L): schedule board with quick outcome actions (`Mark Completed`, `Mark No-Show`, `Add Feedback`).
- `Tenant/SubmitReviewModal` (T): dual-tab modal launched from `MyLeasesPage` to rate both the Property and the Landlord (1–5 stars + comment).
- `Landlord/ReviewsAndRatingsPage` (L): overview of Landlord rating + filterable feed of reviews per property.
- `Landlord/RateTenantModal` (L): launched from `TenantsDirectoryPage` / `TenantHistoryPage` to rate a Tenant.

---

### Module 4 — Rental Applications, Lease Contracts & Co-Occupants

**Backend Services & Required EF Core Logic:**
- `ApplicationService`:
  - `SubmitApplicationAsync` (Tenant): checks property is `Available`, `Move_In_Date >= today`, prevents duplicate `Pending` application by the same Tenant on the same Property, snapshots `Monthly_Rent` from property price.
  - `CancelApplicationAsync` (Tenant): marks `Pending` application as `Withdrawn`.
  - **EF Core SP Migration (`AddSpApplicationApprove`):** Member 3 authors the empty EF Core Migration deploying **`sp_Application_Approve`** (Complex SP #1) via `migrationBuilder.Sql(...)`.
  - `ApproveApplicationAsync` (Landlord): invokes **`sp_Application_Approve`** via EF Core (`ExecuteSqlRawAsync` with `@Lease_ID OUTPUT` parameter) to atomically validate Landlord ownership / `Pending` application / `Available` property, approve the application, auto-reject competing pending applications on the same property, create an `Active` `Lease_Contract`, set property status to `Rented`, and generate initial `Security Deposit` (if > 0) and first `Monthly Rent` invoices for the Tenant.
  - `RejectApplicationAsync` (Landlord): marks `Pending` application as `Rejected` with optional reason in `Notes`.
- `LeaseService`:
  - Tenant views active & past leases with Property Address, District, Landlord Name, terms, deposit, and occupants.
  - Landlord views leases across owned properties and can terminate or renew a lease (terminating/expiring frees property back to `Available`).
  - Admin browses, filters, and updates any lease contract across the platform (`Start_Date`, `End_Date`, `Security_Deposit`, `Terms_And_Conditions`, `Status`).
- `OccupantService`:
  - **Required EF Core LINQ Projection:** Queries `LeaseOccupants` directly, computing `FullName = o.Fname + " " + o.Lname` and exact `Age` in C# from `DateOfBirth` (no database view required).
  - Adds/updates/removes co-occupants on an `Active` lease; enforces total occupants (1 primary tenant + co-occupants) ≤ `Rental_Property.Max_Occupants` (when set); auto-assigns next `Occupant_No`.
- `LandlordTenantDirectoryService`:
  - Lists Landlord's current and past Tenants with rental history, lease statuses, co-occupants, and aggregate Tenant rating (`vw_Tenant_Ratings`).
- `LeaseLifecycleBackgroundService`:
  - Runs daily via EF Core: marks leases past `End_Date` as `Expired`, flips released properties to `Available`, generates monthly `Monthly Rent` invoices for active leases due that billing cycle (**explicitly setting `OriginalAmount = AmountToPay` and `AdjustmentTotal = 0m`**), and marks unpaid past-due invoices as `Overdue`.

**Backend Controllers & API Endpoints (`ApplicationsController`, `LeasesController`, `OccupantsController`, `LandlordTenantsController`):**
| Method | Route | Roles | Summary |
|---|---|---|---|
| `POST` | `/api/applications` | T | Submits a formal rental application (`Move_In_Date`, `Notes`) |
| `GET` | `/api/applications/mine` | T | Lists Tenant's applications with Property Address & Status |
| `PATCH` | `/api/applications/{id}/cancel` | T | Withdraws a `Pending` application |
| `GET` | `/api/landlord/applications` | L | Lists incoming applications (`?status=&propertyId=`) with Tenant Name & Rating |
| `PATCH` | `/api/landlord/applications/{id}/approve` | L | Approves application (`Start_Date`, `End_Date`, `Security_Deposit`, `Terms`) via **`sp_Application_Approve`** |
| `PATCH` | `/api/landlord/applications/{id}/reject` | L | Rejects a `Pending` application with notes |
| `GET` | `/api/leases/mine` | T | Lists Tenant's active and past lease contracts |
| `GET` | `/api/landlord/leases` | L | Lists leases for Landlord's properties |
| `GET` | `/api/leases/{id}` | T,L,A | Full lease details (property, parties, terms, deposit, occupants) |
| `PATCH` | `/api/leases/{id}/terminate` | L,A | Terminates an active lease and restores property availability |
| `GET` | `/api/admin/leases` | A | Browses/filters all leases platform-wide (`?status=&district=&q=`) |
| `PUT` | `/api/admin/leases/{id}` | A | Admin updates lease contract dates, terms, deposit, or status |
| `GET` | `/api/leases/{id}/occupants` | T,L,A | Lists registered co-occupants via EF Core LINQ (computed FullName & Age) |
| `POST` | `/api/leases/{id}/occupants` | T | Adds a co-occupant (enforces `Max_Occupants`) |
| `PUT` | `/api/leases/{id}/occupants/{occupantNo}` | T | Updates co-occupant details |
| `DELETE` | `/api/leases/{id}/occupants/{occupantNo}` | T | Removes a co-occupant |
| `GET` | `/api/landlord/tenants` | L | Lists Landlord's current & past tenants (`?filter=current|past|all`) |
| `GET` | `/api/landlord/tenants/{tenantId}` | L | Detailed tenant profile, rental history, co-occupants & rating |

**Frontend Pages & User Flows:**
- `Tenant/ApplyForPropertyModal` (T): move-in date & applicant notes dialog from `PropertyDetailsPage`.
- `Tenant/MyApplicationsPage` (T): status tracker with `Withdraw` action on pending requests.
- `Tenant/MyLeasesPage` (T): Active vs. Past lease cards with direct actions (`View Details`, `Pay Invoices`, `Report Issue`, `Write Review`).
- `Tenant/LeaseDetailsPage` (T,L,A): contract terms, dates, deposit, and interactive Co-Occupants panel (Add/Edit/Delete for Tenant; read-only for Landlord/Admin).
- `Landlord/ApplicationsInboxPage` (L): applicant queue showing Tenant Name & average rating, with an `Approve & Create Lease` wizard modal (dates, deposit, terms) and `Reject` action.
- `Landlord/TenantsDirectoryPage` & `Landlord/TenantHistoryPage` (L): searchable directory of current/past tenants showing full stay history, co-occupants, and `Rate Tenant` button.
- `Admin/PlatformLeasesPage` (A): searchable platform-wide lease management screen with inline edit drawer.

---

### Module 5 — Tenant Billing, Rent Payments & Admin Invoice Adjustments (Tenant-Only Invoices)

**Backend Services & Required EF Core Logic:**
- `TenantInvoiceService`:
  - **EF Core SP Migration (`AddSpTenantGetInvoices`):** Member 3 authors the empty EF Core Migration deploying **`sp_Tenant_GetInvoices`** (Simple SP #2) via `migrationBuilder.Sql(...)`.
  - Fetches Tenant invoices by invoking **`sp_Tenant_GetInvoices`** via EF Core (`@Tenant_ID`, optional `@Status`, `@Type`), strictly scoped to the authenticated Tenant's `User_ID` and returning `OriginalAmount`, `AdjustmentTotal`, `AmountToPay`, `PaidAmount`, `BalanceDue`, Property Address, and Landlord Name.
  - **Required EF Core LINQ Detail Projection:** Loads single invoice detail by joining `Invoices -> LeaseContract -> RentalApplication -> RentalProperty -> Users` + correlated `RentPayments` (`Status == "Completed"`) sum + associated `Penalties` audit trail, returning `OriginalAmount`, `AdjustmentTotal`, `AmountToPay`, `PaidAmount`, `BalanceDue`, payment history, and adjustment/penalty records.
- `PaymentService`:
  - `PayInvoiceAsync` (Tenant): runs inside `BeginTransactionAsync`; validates invoice belongs to caller, status is `Unpaid` / `Partially Paid` / `Overdue`, `AmountPaid > 0` and `<= BalanceDue` (computed via EF Core sum of completed payments); generates unique `Transaction_Ref`; inserts `Rent_Payment` (`Status = "Completed"`); updates invoice status (`Paid` when fully settled, else `Partially Paid`).
  - `GetLandlordPaymentsAsync` & `GetLandlordOverdueAsync` (Landlord): EF Core LINQ queries projecting completed rent payments received across Landlord's properties and overdue balances (`AmountToPay - CompletedPaidSum`) grouped by Tenant & Property (read-only view of Tenant invoices; Landlords are never billed invoices).
- `AdminInvoiceService`:
  - **Required EF Core LINQ Platform Audit Query:** Filters all Tenant invoices across the platform (`status`, `type`, `district`, `tenantId`) computing `PaidAmount` and `BalanceDue` via EF Core LINQ (no database view required).
  - **Required EF Core Transactional Invoice Adjustment (`AdjustInvoiceAsync`):**
    - Executes inside `Database.BeginTransactionAsync()`.
    - Validates caller is an `Admin`, `AdjustmentAmount != 0`, `Reason` is non-empty, optional `ComplaintId` exists, target invoice is not `Cancelled`, and `invoice.AmountToPay + AdjustmentAmount >= 0`.
    - Initializes `invoice.OriginalAmount ??= invoice.AmountToPay`, updates `invoice.AdjustmentTotal += AdjustmentAmount`, `invoice.AmountToPay += AdjustmentAmount`, `invoice.LastAdjustedBy = adminId`, `invoice.LastAdjustedAt = DateTime.UtcNow`, `invoice.AdjustmentNotes = reason`.
    - Sums completed `RentPayments` on that invoice via EF Core and recalculates `invoice.Status` (`Cancelled` if `NewAmount == 0 && Paid == 0`, `Paid` if `Paid >= NewAmount`, `Partially Paid` if `Paid > 0`, `Overdue` if `DueDate < today`, else `Unpaid`).
    - Resolves the invoice's `Tenant_ID` via `LeaseContract -> RentalApplication` and inserts a matching audit row into `Penalty` (`TenantId`, `LandlordId = null`, `InvoiceId`, `ComplaintId`, `Type = AdjustmentAmount > 0 ? "Addition" : "Deduction"`, `Amount = Math.Abs(AdjustmentAmount)`, `Reason`, `IssuedAt` UTC) unless called internally from `PenaltyService` (which logs its own `Penalty` row to avoid duplicates).
  - `UpdateInvoiceStatusAsync` (Admin): verifies/cancels unpaid invoices cleanly.
  - `MarkPaymentRefundedAsync` (Admin): wraps in `BeginTransactionAsync`, marks a `Completed` `Rent_Payment` as `Refunded` (using the existing `Rent_Payment.Status` column), and recalculates the parent invoice's status.

**Backend Controllers & API Endpoints (`InvoicesController`, `PaymentsController`, `AdminInvoicesController`):**
| Method | Route | Roles | Summary |
|---|---|---|---|
| `GET` | `/api/invoices/mine` | T | Lists authenticated Tenant's invoices (`?status=&type=`) via **`sp_Tenant_GetInvoices`** |
| `GET` | `/api/invoices/{id}` | T,L,A | Invoice detail via EF Core projection: original amount, adjustments, payments, balance due |
| `POST` | `/api/invoices/{id}/pay` | T | Processes online payment (`AmountPaid`, `Method`) and updates invoice status |
| `GET` | `/api/landlord/payments` | L | Lists rent payments received on Landlord's properties (`?propertyId=&from=&to=`) |
| `GET` | `/api/landlord/overdue` | L | Lists overdue Tenant invoices & remaining balances for Landlord's properties |
| `GET` | `/api/admin/invoices` | A | Platform-wide invoice audit via EF Core LINQ (`?status=&type=&district=&tenantId=`) |
| `POST` | `/api/admin/invoices/{id}/adjust` | A | **Admin Increase / Decrease** Tenant invoice (`Amount` signed ±, `Reason`, optional `ComplaintId`) via EF Core transaction |
| `PATCH` | `/api/admin/invoices/{id}/status` | A | Admin status verification / cancellation |
| `PATCH` | `/api/admin/payments/{paymentId}/refund` | A | Marks a completed payment as `Refunded` and recalculates invoice status |

**Frontend Pages & User Flows:**
- `Tenant/MyInvoicesPage` (T): summary KPIs (Total Unpaid, Overdue, Paid) + filterable invoice list showing Property Address, Invoice Type, Original vs. Adjusted Amount, Balance Due, and `Pay Now` button.
- `Tenant/InvoiceDetailsAndPayModal` (T): itemized breakdown (including any Admin increase/decrease reason), payment method selector (`Credit Card`, `Debit Card`, `Bank Transfer`, `Digital Wallet`, `Cash`), amount input (full or partial), and printable receipt confirmation.
- `Landlord/ReceivedPaymentsPage` (L): payment ledger showing Tenant Name, Property Address, Date, Method, Transaction Ref, and Amount.
- `Landlord/OverdueBalancesPage` (L): prioritized list of overdue Tenant balances with days overdue.
- `Admin/InvoicesAuditPage` (A): searchable table of all Tenant invoices with `Increase / Decrease` button, `Verify / Cancel` action, and expandable payment history (with `Mark Refunded` action on completed payments).
- `Admin/AdjustInvoiceModal` (A): clean toggle (`Increase Invoice (+)` vs. `Decrease Invoice (-)`), live preview of `Original -> Current -> New Amount`, mandatory Reason field, and optional Complaint picker.

---

### Module 6 — Complaints, Direct/Complaint Penalties & User Bans (Admin Governance)

**Backend Services & Required EF Core Logic:**
- `ComplaintService`:
  - Tenant or Landlord files a complaint linked to one of their own leases (`Filed_By` derived strictly from authenticated role).
  - Admin filters complaints by status (`Open`, `In Progress`, `Resolved`, `Dismissed`), assigns themselves (`In Progress`), and resolves/dismisses them (`Resolved_At` stamped).
- `PenaltyService`:
  - **Required EF Core Transactional Penalty Engine (`ImposePenaltyAsync`):**
    - Executes inside `Database.BeginTransactionAsync()` supporting **both** Complaint-linked and **Direct (no complaint)** penalties on either a Tenant or a Landlord.
    - **Required C# Validations:** Verifies issuing `Admin` exists; enforces strict recipient XOR (exactly one of `TenantId` or `LandlordId`); validates `Type` is `"Addition"` or `"Deduction"`, `Amount > 0`, `Reason` non-empty, `DueDays >= 0`, and optional `ComplaintId` exists.
    - **Tenant Branch:**
      - If `InvoiceId` is provided: verifies via EF Core LINQ (`Invoices -> LeaseContract -> RentalApplication`) that the invoice belongs strictly to `TenantId` (replaces DB trigger validation), then delegates to `AdminInvoiceService.AdjustInvoiceInternalAsync(..., recordPenalty: false)` and inserts 1 `Penalty` row linked to `InvoiceId`.
      - If `InvoiceId` is null and `Type == "Addition"`: resolves `LeaseId` (explicit or Tenant's active/latest lease, verified to belong to `TenantId`), creates a new `Penalty Adjustment` `Invoice` (**explicitly initializing `OriginalAmount = Amount` and `AdjustmentTotal = 0m`**), and inserts `Penalty` linked to that new invoice.
      - If `InvoiceId` is null and `Type == "Deduction"`: records standalone credit `Penalty` (`InvoiceId = null`).
    - **Landlord Branch (Strict Separation — NEVER touches `Invoices`):**
      - Forces `InvoiceId = null`, inserts `Penalty` for `LandlordId`, and when `Type == "Addition"`, inserts a corresponding `Expense` row (`LandlordId`, `Category = "Penalty"`, `PenaltyId`, `Amount`, `Description = "Admin penalty: " + reason`) after verifying `Penalty.LandlordId == Expense.LandlordId`.
  - Lists all penalties via EF Core LINQ with recipient name, role, source (`Direct` / `Complaint`), and linked invoice/complaint summary; allows Tenants and Landlords to view their own penalties.
- `BanService`:
  - **Mandatory Ban-Requires-Penalty Prerequisite Rule (`BanUserAsync`):**
    - Before banning any Tenant or Landlord, `BanService` **must** verify via EF Core that the user already has **at least one existing non-ban `Penalty` record**:
      `var hasPriorPenalty = await _context.Penalties.AnyAsync(p => (p.TenantId == userId || p.LandlordId == userId) && p.Type != "Ban");`
    - If `hasPriorPenalty == false`, immediately reject with **`400 Bad Request`** (`"Cannot ban user: at least one prior non-ban penalty is required."`).
  - **Required EF Core Transactional Ban Issuance (`BanUserAsync`):**
    - Executes inside `Database.BeginTransactionAsync()`.
    - **Required C# Validations:** Rejects banning any `Admin` or unassigned user (allows ONLY `Tenant` or `Landlord`); enforces the mandatory prior-penalty rule above; validates `Reason` non-empty, optional `ComplaintId` exists, and if temporary (`!IsPermanentBan`), requires `BanEndAt > DateTime.UtcNow` (ban start/issue time is recorded in `IssuedAt` UTC).
    - First expires any stale temporary ban for that user, then checks `Penalties` via EF Core LINQ to reject any overlapping `Active` ban window (`409 Conflict`).
    - Atomically performs BOTH writes:
      1. Inserts the ban audit record into `Penalty` (`Type = "Ban"`, `Amount = 0m`, `TenantId` or `LandlordId`, `Reason`, `IssuedAt` UTC, `BanEndAt`, `IsPermanentBan`, `BanStatus = "Active"`, optional `ComplaintId`). Acting `AdminId` is logged via structured `ILogger<T>`.
      2. Updates `Users` (strictly the 3 ban columns): `IsBanned = true`, `IsPermanentBan = request.IsPermanentBan`, `BanEndAt = request.IsPermanentBan ? null : request.BanEndAt`.
    - Immediately evicts the user from `BanCheckMiddleware` cache so subsequent requests are blocked immediately.
  - **Required EF Core Transactional Ban Lift (`LiftBanAsync`):**
    - Executes inside `Database.BeginTransactionAsync()`: validates `Admin` and confirms target user is currently banned (`user.IsBanned == true`); marks active `Penalty` ban row(s) `BanStatus = "Lifted"` (acting `AdminId` and UTC lift timestamp logged via structured `ILogger<T>`); resets `Users`: `IsBanned = false`, `IsPermanentBan = false`, `BanEndAt = null`; evicts auth cache.
  - Lists active & historical bans via EF Core LINQ joining `Penalties` (`Type == "Ban"`) with `Users`.
- **Automatic Ban Expiration — Dual Guarantee:**
  1. **On-Demand Auto-Unban:** Enforced in both `AuthService.LoginAsync` (Case C) and `BanCheckMiddleware` whenever a user with `IsBanned == true && !IsPermanentBan && BanEndAt <= now` logs in or hits an endpoint (atomically resets `Users` ban flags and sets `Penalty.BanStatus = "Expired"`).
  2. **Scheduled Background Auto-Unban (`BanExpiryBackgroundService`):** Runs every 5 minutes inside a scoped EF Core transaction: queries all users where `IsBanned == true && !IsPermanentBan && BanEndAt <= now`, resets `IsBanned = false`, `IsPermanentBan = false`, `BanEndAt = null` on `Users`, marks their active `Penalty` ban rows `BanStatus = "Expired"`, and evicts their cache entries.

**Backend Controllers & API Endpoints (`ComplaintsController`, `PenaltiesController`, `BansController`):**
| Method | Route | Roles | Summary |
|---|---|---|---|
| `POST` | `/api/complaints` | T,L | Files a complaint on a lease the caller participates in |
| `GET` | `/api/complaints/mine` | T,L | Lists caller's submitted complaints & statuses |
| `GET` | `/api/admin/complaints` | A | Lists all complaints (`?status=&filedBy=&district=`) with Lease, Property & Parties names |
| `PATCH` | `/api/admin/complaints/{id}/status` | A | Updates complaint status (`In Progress`, `Resolved`, `Dismissed`) and assigns `Admin_ID` |
| `POST` | `/api/admin/penalties` | A | Imposes Direct or Complaint-based financial penalty (`Addition`/`Deduction`) via EF Core transaction |
| `GET` | `/api/admin/penalties` | A | Lists all penalties (`?recipientRole=&type=&source=Direct|Complaint`) |
| `GET` | `/api/penalties/mine` | T,L | Lists authenticated user's received penalties (financial & ban history) |
| `POST` | `/api/admin/bans` | A | Bans a Tenant or Landlord (Temporary or Permanent; optional `ComplaintId`) via EF Core transaction |
| `GET` | `/api/admin/bans` | A | Lists active bans (`?activeOnly=true`) and historical ban records |
| `PATCH` | `/api/admin/bans/{userId}/lift` | A | Lifts an active ban early via EF Core transaction |

**Frontend Pages & User Flows:**
- `Shared/FileComplaintModal` (T,L): select Lease (by Property Address) + issue description.
- `Shared/MyComplaintsPage` (T,L): status tracker showing filing date, assigned Admin name, and resolution timestamp.
- `Shared/MyPenaltiesPage` (T,L): transparent history of penalties received, source (`Direct` vs. `Complaint`), linked invoice (for Tenants), and any past ban windows.
- `Admin/ComplaintsQueuePage` (A): investigation queue with status transitions plus one-click action buttons (`Impose Penalty`, `Ban User`, `Adjust Tenant Invoice`) pre-populated with the complaint & party details.
- `Admin/PenaltiesManagementPage` (A): full penalties ledger + **`Issue Penalty` Modal** with explicit switch: **Direct Penalty (No Complaint)** vs. **Complaint-Linked**, Recipient picker (by Name & Role), Type (`Addition` / `Deduction`), Amount, optional Lease/Invoice picker (for Tenants), and Reason.
- `Admin/BansManagementPage` (A): active bans table with countdown/`Ban_End_At` or `Permanent` badge, reason (from `Penalty`), and `Lift Ban` button + **`Issue User Ban` Modal** (`IssueBanModal`) whose user picker excludes Admins, displays each Tenant/Landlord's **prior non-ban penalty count**, disables or validates against banning any user with `0` prior penalties (with a clear tooltip/prompt to impose a financial penalty first), and provides a Temporary (`Ban_End_At`) vs. Permanent toggle, optional Complaint link, and mandatory Reason.

---

### Module 7 — Maintenance Requests, Move-Out Inspections & Deposit Settlements

**Backend Services & Required EF Core Logic:**
- `MaintenanceService`:
  - **EF Core SP Migration (`AddSpMaintenanceRecordCost`):** Member 4 authors the empty EF Core Migration deploying **`sp_Maintenance_RecordCost`** (Complex SP #2) via `migrationBuilder.Sql(...)`.
  - `CreateRequestAsync` (Tenant): **Required C# Validation** — `Maintenance_Request.Lease_ID` is `NOT NULL` and `Tenant_ID` is removed from `Maintenance_Request` (always resolved via `Lease_Contract -> Rental_Application -> Tenant_ID`). Verifies via EF Core LINQ (`LeaseContracts -> RentalApplication`) that the required `LeaseId` belongs strictly to the requesting `TenantId` and is `Active` before creating the `Maintenance_Request`.
  - `StartWorkAsync` (Landlord): verifies Landlord owns the request's property, moves request from `Open` to `In Progress`, and optionally sets `Estimated_Cost`.
  - `ResolveInternalAsync` (Landlord): links a Landlord `Service_Order` to the `Maintenance_Request`, computes the order total via EF Core LINQ (`OrderItems.Sum(oi => oi.Quantity * oi.Price)`), and invokes **`sp_Maintenance_RecordCost`** via EF Core (`@Req_ID`, `@Amount`, `@Description`, `@Order_ID`, `@Resolution_Method`, `@Mark_Resolved`, `@Expense_ID OUTPUT`) — automatically linking the order, recording/updating the Landlord's `Expenses` entry, and setting `Actual_Cost`, `Resolution_Method`, `Resolved_Date`, and `Status = "Resolved"`.
  - `ResolveExternalAsync` (Landlord): accepts external contractor cost, description, and resolution method, and invokes **`sp_Maintenance_RecordCost`** (`@Order_ID = NULL`) — directly logging a `Maintenance` Expense for the Landlord and marking the request `Resolved`.
  - `CloseRequestAsync` (Tenant): confirms repair completion (`Resolved` → `Closed`).
  - **Required EF Core LINQ Cost Projection:** Lists maintenance requests with Tenant Name (projected via `Lease.Application.Tenant`), Property Address, District, Landlord Name, Estimated/Actual Cost, and correlated `RecordedExpense` (sum of `Expenses` linked via `Maintenance_Req_ID` or linked `Service_Order`) without requiring any database view.
- `InspectionService`:
  - `CreateInspectionReportAsync` (Landlord): verifies Landlord owns the lease's property and creates one move-out `Inspection_Report` per `Lease_Contract` (enforces 1:1 per lease).
  - `AddDamageRecordAsync` / `UpdateDamageRecordAsync` / `DeleteDamageRecordAsync` (Landlord): manages itemized `Damage_Record` entries (`Item_No`, `Description`, `Cost`) while the report is not yet finalized (`InvoiceId == null`).
  - `ConvertDamageToMaintenanceAsync` (Landlord): converts a specific `Damage_Record` `(Report_ID, Item_No)` into a linked `Maintenance_Request` (1:1 per damage item, setting required `LeaseId` from the inspection's lease; `Tenant_ID` is derived via `Lease_Contract -> Rental_Application -> Tenant_ID`) so it can be repaired and logged into Landlord `Expenses`.
- `DepositSettlementService`:
  - **Stored Procedure Deposit Settlement (`FinalizeDepositSettlementAsync` via `dbo.sp_Inspection_FinalizeDeposit`):**
    - Invokes **`dbo.sp_Inspection_FinalizeDeposit`** via EF Core `SqlQueryRaw<DepositSettlementSpRowDto>` (`20261217100500_AddSpInspectionFinalizeDeposit` + `20261217120000_SyncProgrammabilityUtcAndViews`).
    - Verifies Landlord owns the inspection's property and `Inspection_Report.Invoice_ID == null` (`409` if already finalized), acquiring `UPDLOCK, HOLDLOCK` row locks.
    - Sums `Damage_Record.Cost` and compares against `Lease_Contract.Security_Deposit`.
    - Computes `BalanceBilledToTenant = MAX(0, TotalDamages - SecurityDeposit)` and `DepositToReturnToTenant = MAX(0, SecurityDeposit - TotalDamages)`.
    - If `BalanceBilledToTenant > 0`: inserts an `Inspection Settlement` Tenant `Invoice` (using UTC `CONVERT(DATE, GETUTCDATE())`, initializing `Original_Amount = BalanceBilledToTenant` and `Adjustment_Total = 0m`) and stamps `Inspection_Report.Invoice_ID`.
    - Returns the complete settlement breakdown DTO (`SecurityDeposit`, `TotalDamages`, `BalanceBilledToTenant`, `DepositToReturnToTenant`, `SettlementInvoiceId`).

**Backend Controllers & API Endpoints (`MaintenanceController`, `InspectionsController`):**
| Method | Route | Roles | Summary |
|---|---|---|---|
| `POST` | `/api/maintenance` | T | Reports a maintenance issue on Tenant's active lease (EF Core ownership validation) |
| `GET` | `/api/maintenance/mine` | T | Lists Tenant's maintenance requests & repair status |
| `PATCH` | `/api/maintenance/{id}/close` | T | Confirms resolved repair and sets status to `Closed` |
| `GET` | `/api/landlord/maintenance` | L | Lists maintenance requests & costs across Landlord's properties via EF Core LINQ |
| `PATCH` | `/api/landlord/maintenance/{id}/start` | L | Moves request to `In Progress` (+ optional `EstimatedCost`) |
| `POST` | `/api/landlord/maintenance/{id}/resolve-internal` | L | Links `ServiceOrderId` and records Landlord Expense via **`sp_Maintenance_RecordCost`** |
| `POST` | `/api/landlord/maintenance/{id}/resolve-external` | L | Records external repair cost directly into Landlord `Expenses` via **`sp_Maintenance_RecordCost`** |
| `POST` | `/api/landlord/inspections` | L | Creates a move-out inspection report for a lease |
| `GET` | `/api/inspections/lease/{leaseId}` | T,L,A | Retrieves inspection report, itemized damages & deposit settlement summary |
| `POST` | `/api/landlord/inspections/{reportId}/damages` | L | Adds an itemized damage record (`Description`, `Cost`) |
| `PUT` | `/api/landlord/inspections/{reportId}/damages/{itemNo}` | L | Updates an itemized damage record (before settlement) |
| `DELETE` | `/api/landlord/inspections/{reportId}/damages/{itemNo}` | L | Removes a damage record (before settlement / if not converted) |
| `POST` | `/api/landlord/inspections/{reportId}/damages/{itemNo}/to-maintenance` | L | Converts a damage item into a `Maintenance_Request` |
| `POST` | `/api/landlord/inspections/{reportId}/finalize` | L | Finalizes move-out deposit settlement via **`sp_Inspection_FinalizeDeposit`** |

**Frontend Pages & User Flows:**
- `Tenant/ReportMaintenanceModal` (T): select active lease (by Property Address) + issue description.
- `Tenant/MyMaintenancePage` (T): status tracker (`Open` → `In Progress` → `Resolved` → `Closed`) with `Confirm & Close` action.
- `Landlord/MaintenanceBoardPage` (L): Kanban/tabular board filtered by property & status, showing Tenant Name, Property Address, Estimated vs. Actual Cost.
- `Landlord/ResolveMaintenanceModal` (L): two-tab resolution flow:
  - **Resolve Internally:** pick or launch a Landlord `Service_Order` → auto-records Expense.
  - **Resolve Externally:** enter contractor cost, method, and notes → auto-records Expense.
- `Landlord/MoveOutInspectionPage` (L): select lease → create report → add itemized damages with running sum vs. Security Deposit → one-click `Convert to Maintenance` per item → `Finalize Deposit Settlement` button showing generated shortfall invoice or refundable deposit amount.
- `Tenant/InspectionSettlementView` (T): read-only itemized damage breakdown, deposit comparison, and direct link to pay any `Inspection Settlement` invoice.

---

### Module 8 — Service Catalog, Service Orders & Landlord Expenses (Landlord-Only Expenses)

**Backend Services & Required EF Core Logic:**
- `ServiceCatalogService`:
  - Admin adds, updates, and activates/deactivates `Service_Package` catalog offerings (furniture, repair, decoration, HVAC, plumbing, etc.).
  - Landlords (and Tenants read-only) browse active packages filtered by `Service_Category` and keyword.
- `ServiceOrderService`:
  - Landlord creates a `Service_Order` containing one or more `Order_Item`s inside `BeginTransactionAsync` (snapshots current `Service_Package.Price` into `Order_Item.Price`), optionally validating that any linked `Maintenance_Req_ID` belongs to a property owned by the same Landlord.
  - **Required EF Core LINQ Order Total Projection:** Computes `TotalAmount = order.OrderItems.Sum(oi => oi.Quantity * oi.Price)` directly via EF Core LINQ (no database view required).
  - Enforces valid status transitions (`Pending` → `Confirmed` → `In Progress` → `Completed`, or `Cancelled` before completion).
  - **Expense Integration & Ownership Validation:** When a standalone `Service_Order` transitions to `Completed`, validates `order.LandlordId == currentLandlordId` and inserts a Landlord `Expense` record (`Category = "Service Order"`, `OrderId = order.OrderId`, `Amount = TotalAmount`). When linked to a `Maintenance_Request`, delegates to **`sp_Maintenance_RecordCost`**.
- `LandlordExpenseService`:
  - **EF Core SP Migration (`AddSpLandlordGetFinancialSummary`):** Member 4 authors the empty EF Core Migration deploying **`sp_Landlord_GetFinancialSummary`** (Simple SP #3) via `migrationBuilder.Sql(...)`.
  - Strictly scoped to the authenticated Landlord's `User_ID`.
  - **Required C# Ownership Validation:** Before saving any `Expense`, validates that any referenced `OrderId`, `MaintenanceReqId` (via `LeaseContract -> RentalApplication -> RentalProperty`), or `PenaltyId` belongs strictly to the same `LandlordId`.
  - Lists all Landlord expenses filtered by `Category` (`Maintenance`, `Service Order`, `Penalty`, `Other`) and date range.
  - Allows logging, editing, and deleting manual expenses (`Category = "Other"` only; system-generated `Maintenance`, `Service Order`, and `Penalty` expenses are read-only for audit integrity).
  - Invokes **`sp_Landlord_GetFinancialSummary`** via EF Core (`@Landlord_ID`, optional `@From_Date`, `@To_Date`) for top-level Rent Collected / Overdue / Total Expenses / Net Income, combined with an **EF Core LINQ `.GroupBy(e => e.Category)`** query for category totals (`Count`, `Sum`, `Average`, `Min`, `Max`).

**Backend Controllers & API Endpoints (`ServiceCatalogController`, `ServiceOrdersController`, `LandlordExpensesController`):**
| Method | Route | Roles | Summary |
|---|---|---|---|
| `GET` | `/api/catalog` | T,L,A | Lists active `Service_Package` offerings (`?category=&q=`) |
| `GET` | `/api/admin/catalog` | A | Lists all catalog packages (including inactive) |
| `POST` | `/api/admin/catalog` | A | Creates a new `Service_Package` (`Admin_ID` stamped) |
| `PUT` | `/api/admin/catalog/{id}` | A | Updates package title, category, description, estimated time, price |
| `PATCH` | `/api/admin/catalog/{id}/toggle` | A | Activates or deactivates a catalog package |
| `POST` | `/api/landlord/orders` | L | Places a `Service_Order` with `items[]` and optional `maintenanceReqId` |
| `GET` | `/api/landlord/orders` | L | Lists Landlord's service orders with items & EF Core computed `TotalAmount` |
| `GET` | `/api/landlord/orders/{id}` | L,A | Order details, line items, linked maintenance request (if any) |
| `PATCH` | `/api/landlord/orders/{id}/status` | L,A | Advances status (`Confirmed`/`In Progress`/`Completed`/`Cancelled`); auto-logs Expense on `Completed` |
| `GET` | `/api/landlord/expenses` | L | Lists Landlord-only expenses (`?category=&from=&to=`) |
| `POST` | `/api/landlord/expenses` | L | Logs a manual Landlord property expense (`Category = Other`) |
| `PUT` | `/api/landlord/expenses/{id}` | L | Updates a manual (`Other`) expense |
| `DELETE` | `/api/landlord/expenses/{id}` | L | Deletes a manual (`Other`) expense |
| `GET` | `/api/landlord/finance/summary` | L | Calls **`sp_Landlord_GetFinancialSummary`** + EF Core category breakdown |

**Frontend Pages & User Flows:**
- `Admin/ServiceCatalogPage` (A): full catalog management table with category filter, Add/Edit modal, and Active/Inactive toggle switch.
- `Landlord/ServiceMarketplacePage` (L): browsable service package cards with shopping-cart drawer, quantity controls, optional Maintenance Request selector (by Property Address & Issue), and `Place Order` checkout.
- `Landlord/MyServiceOrdersPage` (L): order history with status progression buttons (`Confirm`, `Start`, `Mark Completed`, `Cancel`) and computed totals.
- `Tenant/BrowseServicesPage` (T): clean read-only catalog browser showing available platform service packages and estimated times.
- `Landlord/ExpensesManagerPage` (L): category summary pills (`Maintenance`, `Service Order`, `Penalty`, `Other`), date-range filter, expense ledger, and `Log Manual Expense` modal.
- `Landlord/FinancialSummaryPage` (L): KPI cards (`Rent Collected`, `Overdue Balance`, `Total Expenses`, `Net Income`) + category breakdown pie chart.

---

### Module 9 — GUI Analytics & Statistical Reporting (10 Managerial + 4 Detailed Reports)

All reports are computed live via **EF Core LINQ projections & aggregations** over the 25 base tables (plus the 3 active rating views for M5) and rendered directly in the React GUI using `KpiCard`, `ChartCard` (Recharts), and `DataTable` (group-by, multi-column sort, filter, CSV export).

**Backend Services (`ManagerialReportServiceA`, `ManagerialReportServiceB`, `DetailedReportServiceC`) & Endpoints (`ReportsController`):**

#### A. Managerial Statistical Reports (10 Reports — Exceeds `DB_Project.pdf` minimum of 8)
| # | Endpoint (`GET`) | Roles | EF Core LINQ Numeric Metrics (Min / Max / Avg / Count / Sum) & Visual |
|---|---|---|---|
| **M1** | `/api/admin/reports/managerial/platform-overview` | A | User counts by Role, Active vs. Banned Users, Properties by Status, Active Leases count (KPI Cards + Donut) |
| **M2** | `/api/admin/reports/managerial/revenue-collection` | A | Total, Avg, Min, Max Completed Rent Payments; Collection Rate % (`Paid / Billed`); Total Overdue Balance (KPI Cards + Bar) |
| **M3** | `/api/admin/reports/managerial/district-pricing` | A | Min, Max, Avg Monthly Rent & Avg Property Size grouped by `Rental_Property.District` (Grouped Bar Chart) |
| **M4** | `/api/admin/reports/managerial/district-occupancy` | A | Occupancy Rate % (`Rented / Total`), Available count, Rented count per `District` (Horizontal Bar Chart) |
| **M5** | `/api/admin/reports/managerial/ratings-benchmark` | A | Platform Avg, Min, Max ratings across Properties, Landlords, and Tenants (`vw_Rental_Property_Ratings`, `vw_Landlord_Ratings`, `vw_Tenant_Ratings`) + Top 5 & Bottom 5 entities (KPI Cards + Bar) |
| **M6** | `/api/admin/reports/managerial/maintenance-kpis` | A | Open/In-Progress/Resolved counts, Avg/Max Resolution Days, Total/Avg/Min/Max Maintenance Cost via EF Core LINQ over `MaintenanceRequests` & `Expenses` (KPI Cards + Bar) |
| **M7** | `/api/admin/reports/managerial/marketplace-kpis` | A | Total Service Orders value, Avg/Min/Max Order Total (`OrderItems.Sum(Quantity * Price)`), Top Service Categories by spend (KPI Cards + Pie) |
| **M8** | `/api/admin/reports/managerial/governance-kpis` | A | Complaints by Status, Avg Complaint Resolution Hours, Total Financial Penalties (Direct vs. Complaint), Active & Permanent Bans count (KPI Cards + Stacked Bar) |
| **M9** | `/api/admin/reports/managerial/landlord-net-benchmark` | A | Min, Max, Avg Landlord Net Income & Total Expenses per Category via EF Core `.GroupBy()` over `Expenses` & `RentPayments` (KPI Cards + Bar) |
| **M10** | `/api/admin/reports/managerial/leasing-funnel` | A | Viewing Completion & No-Show Rates %, Application Approval Rate %, Avg Lease Duration (days) & Avg Security Deposit (KPI Cards + Funnel Bar) |

#### B. Detailed Tabular Reports (4 Reports — Exceeds `DB_Project.pdf` minimum of 3)
| # | Endpoint (`GET`) | Roles | Grouping, Sorting & Columns Displayed in GUI `DataTable` |
|---|---|---|---|
| **D1** | `/api/admin/reports/detailed/district-invoices` | A | EF Core LINQ grouped by `District` → `Invoice Status` → `Invoice Type`; Invoice Count, Original Total, Net Adjustments, Billed Total, Paid Total, Balance Due; sortable & filterable by District/Date |
| **D2** | `/api/landlord/reports/detailed/property-statement` | L | EF Core LINQ grouped by `Property Address` → `Year-Month`; Rent Collected, Maintenance Expenses, Service Order Expenses, Penalty/Other Expenses, Net Cash Flow; filterable by date range & property |
| **D3** | `/api/reports/detailed/maintenance-audit` | L,A | Scoped to own properties for `L` / all properties for `A`; EF Core LINQ grouped by `Property Address` → `Status`; Tenant Name, Request Date, Resolved Date, Resolution Days, Method, Estimated Cost, Actual Cost, Recorded Expense |
| **D4** | `/api/admin/reports/detailed/governance-ledger` | A | EF Core LINQ grouped by `Recipient Role` → `Penalty Type` (`Addition`, `Deduction`, `Ban`) → `Source` (`Direct`, `Complaint`); Recipient Name, Reason, Amount or Ban Period Summary, Status, Issued Date, Property Address |

**Frontend Pages:**
- `Admin/ManagerialDashboardPage` (A): executive dashboard organized in 2 sections (Operations & Market M1–M5; Maintenance, Finance & Governance M6–M10) with refresh button and date filters.
- `Admin/DetailedReportsPage` (A): tabbed report studio (`District Invoices D1`, `Maintenance Audit D3`, `Governance Ledger D4`) with group-by toggles, multi-column sorting, search filters, and one-click CSV export.
- `Landlord/LandlordReportsPage` (L): Landlord financial KPIs + tabbed detailed tables (`Property Statement D2`, `Maintenance Audit D3`) with date-range filters and CSV export.

---

## 5. Equal Work Distribution Across 4 Team Members

### 5.1 Balanced Workload Matrix
Every member owns a strictly equal vertical slice combining **Backend Controllers + EF Core Services/Transactions/Validations + SP Integration + React Pages + Final Submission Deliverables**.

| Metric | Member 1 | Member 2 | Member 3 | Member 4 | Total |
|---|---:|---:|---:|---:|---:|
| **Owned Modules** | M0 (Core Shell) + M1 + M6 | M2 + M3 + M9 (M1–M5, D1) | M4 + M5 + M9 (M6–M10, D2) | M7 + M8 + M9 (D3, D4) | 10 |
| **API Endpoints** | 19 (+ Core Auth/Ban Middleware & Shell) | 28 (+ 6 Report Endpoints) | 27 (+ 6 Report Endpoints) | 28 (+ 2 Report Endpoints + Export) | **102** |
| **Backend Services / Jobs** | 7 (`Auth`, `Profile`, `UserMgmt`, `Complaint`, `Penalty`, `Ban`, `BanExpiryJob`) | 7 (`PropertyDiscovery`, `LandlordProperty`, `Moderation`, `Amenity`, `Viewing`, `Review`, `ReportA`) | 8 (`Application`, `Lease`, `Occupant`, `TenantDir`, `LeaseJob`, `TenantInvoice`, `Payment`, `AdminInvoice` + `ReportB`) | 7 (`Maintenance`, `Inspection`, `Deposit`, `Catalog`, `Order`, `Expense`, `ReportC`) | **29** |
| **EF Core SP Migrations & Integrations (5 SPs)** | Empty `InitialBaseline` migration (records existing 25 tables cleanly without recreating them) | **1 Simple SP Migration + Integration:** `AddSpPropertySearch` (`sp_Property_Search`) + 3 Rating Views | **1 Simple + 1 Complex SP Migrations + Integration:** `AddSpTenantGetInvoices` (`sp_Tenant_GetInvoices`), `AddSpApplicationApprove` (`sp_Application_Approve`) | **1 Simple + 1 Complex SP Migrations + Integration:** `AddSpLandlordGetFinancialSummary` (`sp_Landlord_GetFinancialSummary`), `AddSpMaintenanceRecordCost` (`sp_Maintenance_RecordCost`) | **Baseline + 5 SP Migrations** (3 Simple + 2 Complex) |
| **Migrated EF Core Logic Owned** | 3-step Login ban check + On-demand & Scheduled auto-unban + Ban-Requires-Penalty prerequisite + `PenaltyService`/`BanService` tx + `BanCheckMiddleware` | `PropertyModeration` complaint-count LINQ + Reviews eligibility LINQ + M1–M5 & D1 LINQ | `AdminInvoiceService` adjust tx + `Invoice` original-amount init + `Occupant` LINQ + `Invoice` balance LINQ + M6–M10 & D2 LINQ | `DepositSettlement` finalize tx + `Maintenance` lease validation + `Expense` owner validation + `Order` totals & `Maintenance` cost LINQ + D3/D4 LINQ | **100% Covered** |
| **Frontend Pages / Modals** | 13 (+ 4 Layouts & Auth/Ban Guards) | 14 (+ Shared `DataTable` & `EntitySelect`) | 14 (+ M6–M10 Widgets & D2 Tab) | 14 (+ Shared `ChartCard` & CSV Export) | **55** |
| **Submission Deliverables** | Schema Report + Cover Page Template | GUI Usability Audit (Zero IDs) + Swagger/API Docs | `ID.txt` + Workload Document + Demo Script | E2E Integration Testing + Final Submission Package & README | **Balanced** |

---

### 5.2 Per-Member Ownership & Git Conflict-Free Folder Boundaries

#### Member 1 — Core Foundation, Security, User Control & Admin Governance
- **Backend Ownership:**
  - Core Shell: `Program.cs`, `AppDbContext.cs` (3 ban columns on `Users`, plus `Penalty`/`Invoices`/`Maintenance`/`Expenses` columns), `Migrations/InitialBaseline` (empty EF Core baseline migration), `Security/*` (including removing plaintext fallback in `TokenService.cs`), `Middleware/{ExceptionHandlingMiddleware,BanCheckMiddleware}.cs`, `DTOs/Common/*`
  - Controllers: `AuthController`, `UsersController`, `ComplaintsController`, `PenaltiesController`, `BansController`
  - Services: `AuthService`, `ProfileService`, `UserManagementService`, `ComplaintService`, `PenaltyService`, `BanService`, `BanExpiryBackgroundService`
  - **Key EF Core Tasks:** Implement 2-step `LoginAsync` (credentials first → Permanent/Temporary ban block → on-demand auto-unban of expired temporary bans → JWT); implement `BanCheckMiddleware` (3-column `Users` check + on-demand auto-unban); `ProfileService` FullName/Age LINQ; `PenaltyService.ImposePenaltyAsync` transaction (Direct or Complaint, Tenant invoice vs. Landlord Expense + Tenant invoice ownership check); `BanService.BanUserAsync` (strict **Ban-Requires-Penalty** prerequisite check, block banning Admins, block overlapping active bans, atomic `Penalty` ban insert + 3-column `Users` update) & `LiftBanAsync`; `BanExpiryBackgroundService` scheduled 5-minute auto-unban job.
- **Frontend Ownership:**
  - Shell: `src/services/apis/client.ts`, `src/contexts/*`, `src/layouts/*`, `src/components/{StatusBadge,ConfirmDialog,ToastContainer}.tsx`, `src/components/modal/BaseModal.tsx`
  - Pages: `src/pages/auth/*` (including Permanent vs. Temporary `Ban_End_At` login banners), `src/pages/shared/{profile,complaints}/*`, `src/pages/admin/{users,complaints,penalties,bans}/*` (including `IssueBanModal` displaying prior penalty count & disabling users with 0 penalties)
- **Submission Deliverables:** Final Database Schema Report (corrected EER diagram + relational schema diagram with PKs, FKs, and constraints) + Cairo University Cover Page template for all reports.

#### Member 2 — Property Discovery, Moderation, Amenities, Viewings, Reviews & Reports Part A
- **Backend Ownership:**
  - Migrations: `Migrations/AddSpPropertySearch` (deploys **`sp_Property_Search`** via `migrationBuilder.Sql(...)`)
  - Controllers: `PropertiesController`, `AmenitiesController`, `ViewingsController`, `ReviewsController`, `ReportsPartAController`
  - Services: `PropertyDiscoveryService` (integrates **`sp_Property_Search`**), `LandlordPropertyService`, `PropertyModerationService`, `AmenityService`, `ViewingService`, `ReviewService`, `ManagerialReportServiceA` (M1–M5 + D1)
  - **Key EF Core Tasks:** Author & apply `AddSpPropertySearch` EF Core Migration and integrate `sp_Property_Search`; implement `PropertyModerationService` flagged-properties complaint count LINQ aggregation & Force-Delist transaction; implement 3-way Review eligibility checks & ratings via the 3 retained rating views; implement EF Core LINQ reports M1–M5 and Detailed Report D1.
- **Frontend Ownership:**
  - Shared UI: `src/components/common/DataTable.tsx`, `src/components/card/StatCard.tsx`
  - Pages: `src/pages/landing/*`, `src/pages/admin/{properties,amenities,viewings,reports}/*`, `src/pages/landlord/{properties,viewings,reviews}/*`, `src/pages/tenant/{viewings,reviews}/*` (`AdminManagerialReportsPage` M1–M5 & `D1`)
- **Submission Deliverables:** Cross-app GUI Usability & Operation-Oriented Audit (verifying zero raw IDs shown to users and consistent naming across all 55 screens) + API Swagger/Postman collection export.

#### Member 3 — Rental Applications, Leases, Co-Occupants, Tenant Billing & Reports Part B
- **Backend Ownership:**
  - Migrations: `Migrations/AddSpApplicationApprove` (deploys **`sp_Application_Approve`**) and `Migrations/AddSpTenantGetInvoices` (deploys **`sp_Tenant_GetInvoices`**) via `migrationBuilder.Sql(...)`
  - Controllers: `ApplicationsController`, `LeasesController`, `OccupantsController`, `LandlordTenantsController`, `InvoicesController`, `PaymentsController`, `AdminInvoicesController`, `ReportsPartBController`
  - Services: `ApplicationService` (integrates **`sp_Application_Approve`**), `LeaseService`, `OccupantService`, `LandlordTenantDirectoryService`, `LeaseLifecycleBackgroundService`, `TenantInvoiceService` (integrates **`sp_Tenant_GetInvoices`**), `PaymentService`, `AdminInvoiceService`, `ManagerialReportServiceB` (M6–M10 + D2)
  - **Key EF Core Tasks:** Author & apply `AddSpApplicationApprove` and `AddSpTenantGetInvoices` EF Core Migrations and integrate both SPs; implement `AdminInvoiceService.AdjustInvoiceAsync` EF Core transaction (signed +/- adjustment, recalculating `Status`, logging `Penalty` audit row); enforce `OriginalAmount = AmountToPay` / `AdjustmentTotal = 0m` initialization on all new invoices; implement `OccupantService` FullName/Age LINQ; implement EF Core invoice balance & payment refund transactions; implement EF Core LINQ reports M6–M10 and Detailed Report D2.
- **Frontend Ownership:**
  - Pages: `src/pages/tenant/{applications,invoices}/*`, `src/pages/landlord/{applications,payments,tenants}/*`, `src/pages/shared/leases/*`, `src/pages/admin/invoices/*`, `src/pages/landlord/finances/LandlordReportsPage.tsx` (`D2`), `src/pages/admin/reports/AdminManagerialReportsPage.tsx` (`M6–M10`)
- **Submission Deliverables:** `ID.txt` (team & member roster), Workload Distribution Document (explicitly listing every file/endpoint/page owned by each member for individual grading), and Live Demo Script covering all 3 roles + business rules.

#### Member 4 — Maintenance, Move-Out Inspections, Service Marketplace, Expenses & Reports Part C
- **Backend Ownership:**
  - Migrations: `Migrations/AddSpMaintenanceRecordCost` (deploys **`sp_Maintenance_RecordCost`**) and `Migrations/AddSpLandlordGetFinancialSummary` (deploys **`sp_Landlord_GetFinancialSummary`**) via `migrationBuilder.Sql(...)`
  - Controllers: `MaintenanceController`, `InspectionsController`, `ServiceCatalogController`, `ServiceOrdersController`, `LandlordExpensesController`, `ReportsPartCController`
  - Services: `MaintenanceService` (integrates **`sp_Maintenance_RecordCost`**), `InspectionService`, `DepositSettlementService`, `ServiceCatalogService`, `ServiceOrderService`, `LandlordExpenseService` (integrates **`sp_Landlord_GetFinancialSummary`**), `DetailedReportServiceC` (D3 & D4)
  - **Key EF Core Tasks:** Author & apply `AddSpMaintenanceRecordCost` and `AddSpLandlordGetFinancialSummary` EF Core Migrations and integrate both SPs; implement `DepositSettlementService.FinalizeDepositSettlementAsync` EF Core transaction (summing damages, computing shortfall/refund, generating `Inspection Settlement` invoice with `OriginalAmount` initialized, linking `Inspection_Report.Invoice_ID`); implement `MaintenanceService` Tenant lease ownership validation & cost breakdown LINQ; implement `ServiceOrderService` order-total LINQ & completion-to-expense logic; implement `LandlordExpenseService` Landlord ownership validation (order/maintenance/penalty) & category `.GroupBy()` LINQ; implement Detailed Reports D3 & D4.
- **Frontend Ownership:**
  - Shared UI: `src/components/card/ChartCard.tsx`, `src/utils/csvExport.ts`
  - Pages: `src/pages/{tenant,landlord,admin}/maintenance/*`, `src/pages/{tenant,landlord}/inspections/*`, `src/pages/{admin,landlord,tenant}/services/*`, `src/pages/landlord/{expenses,finances}/*`, `src/pages/admin/reports/AdminDetailedReportsPage.tsx`, `src/pages/landlord/finances/LandlordReportsPage.tsx` (`D3`, `D4`)
- **Submission Deliverables:** End-to-end integration test pass (verifying Direct Penalties, Bans, Invoice Adjustments, Tenant-only Invoices, Landlord-only Expenses, Maintenance-to-Expenses, all 5 SPs, and all 14 reports) + Final Soft-Copy Submission Archive & `README.md`.

> **Shared-File Merge Rule:** Only `Program.cs` (DI lines) and `src/routes/AppRoutes.tsx` are touched by multiple members. Each member registers their own services via a dedicated extension method (`AddMember1Services()`, `AddMember2Services()`, `AddMember3Services()`, `AddMember4Services()`) and their own route array (`member1Routes`, `member2Routes`, `member3Routes`, `member4Routes`), eliminating Git merge conflicts.

---

### 5.3 Phased Execution Order & Dependency Plan

```mermaid
flowchart TD
  P0["Phase 0 (Day 1): Repo Sync, AppDbContext Column Updates & Dev Auth Stub — Member 1 leads"] --> P1
  P1["Phase 1 (Days 2-4): Parallel Core Build"]
  P1 --> M1P1["M1: Strict Hash Login, BanCheckMiddleware, Layouts, Profile LINQ"]
  P1 --> M2P1["M2: Amenities, Property CRUD, sp_Property_Search, DataTable/EntitySelect"]
  P1 --> M3P1["M3: Applications, Leases & Occupants LINQ"]
  P1 --> M4P1["M4: Service Catalog, Service Orders LINQ, ChartCard/CSV"]
  M1P1 --> P2["Phase 2 (Days 5-8): Transactional Workflows"]
  M2P1 --> P2
  M3P1 --> P2
  M4P1 --> P2
  P2 --> M1P2["M1: Users Admin & Complaints Queue"]
  P2 --> M2P2["M2: Listing Moderation, Complaint-Count LINQ & Viewings"]
  P2 --> M3P2["M3: sp_Application_Approve, Co-Occupants, sp_Tenant_GetInvoices"]
  P2 --> M4P2["M4: Maintenance Requests, Lease Check & sp_Maintenance_RecordCost -> Expenses"]
  M1P2 --> P3["Phase 3 (Days 9-12): EF Core Governance, Billing & Inspections"]
  M2P2 --> P3
  M3P2 --> P3
  M4P2 --> P3
  P3 --> M1P3["M1: EF Core PenaltyService, BanService, LiftBan & BanExpiryJob"]
  P3 --> M2P3["M2: Three-Way Reviews (Property/Landlord/Tenant)"]
  P3 --> M3P3["M3: Payments, Overdue LINQ, EF Core Admin Invoice +/- & Refunds"]
  P3 --> M4P3["M4: Inspections, EF Core Deposit Settlement, Expenses & sp_Landlord_GetFinancialSummary"]
  M1P3 --> P4["Phase 4 (Days 13-15): GUI Reports & Deliverables"]
  M2P3 --> P4
  M3P3 --> P4
  M4P3 --> P4
  P4 --> P5["Phase 5 (Days 16-18): Full Integration, E2E QA, Docs & Demo Rehearsal"]
```

| Phase | Timeline | Member 1 Starts With | Member 2 Starts With | Member 3 Starts With | Member 4 Starts With |
|---|---|---|---|---|---|
| **Phase 0** | Day 1 | Update `AppDbContext` models, push empty `InitialBaseline` EF Core migration, remove plaintext fallback in `TokenService`, push base shell | Pull repo, design `DataTable` & `EntitySelect` props | Pull repo, scaffold Leasing & Billing DTOs | Pull repo, design `ChartCard` & CSV export utility |
| **Phase 1** | Days 2–4 | 3-step `AuthService.LoginAsync` (auto-unban on expired), `BanCheckMiddleware`, `ProfileService` LINQ, Role Layouts | `AmenityService`, `LandlordPropertyService`, EF Migration `AddSpPropertySearch` + **`sp_Property_Search`** | `ApplicationService`, `LeaseService`, `OccupantService` LINQ, Apply/Leases pages | `ServiceCatalogService`, `ServiceOrderService` LINQ, Catalog/Marketplace pages |
| **Phase 2** | Days 5–8 | `UserManagementService` (Create Admin/Landlord), `ComplaintService`, Users & Complaints UI | `PropertyModerationService` (Complaint-count LINQ, Approve/Reject/Force-Delist), `ViewingService` | EF Migrations `AddSpApplicationApprove` & `AddSpTenantGetInvoices` + **`sp_Application_Approve`** & **`sp_Tenant_GetInvoices`** | EF Migration `AddSpMaintenanceRecordCost` + `MaintenanceService` (Tenant lease check + **`sp_Maintenance_RecordCost`** -> Expenses) |
| **Phase 3** | Days 9–12 | EF Core `PenaltyService` tx, `BanService` tx (strict **Ban-Requires-Penalty** check + `Ban`/`Lift`), `BanExpiryBackgroundService` | `ReviewService` (3-way reviews + 3 rating views), Reviews & Rate Tenant UI | `PaymentService`, EF Core `AdminInvoiceService` (+/- adjust tx), `LeaseLifecycleBackgroundService` | `InspectionService`, EF Core `DepositSettlementService` tx, EF Migration `AddSpLandlordGetFinancialSummary` + **`sp_Landlord_GetFinancialSummary`** |
| **Phase 4** | Days 13–15 | Final Schema Report + Cover Page template; assist integration | Managerial M1–M5 + Detailed D1 + Admin Dashboard shell | Managerial M6–M10 + Detailed D2 + `ID.txt` & Workload doc | Detailed D3 & D4 + Landlord Reports page + CSV Export |
| **Phase 5** | Days 16–18 | Security & Ban enforcement verification across all endpoints | Full GUI Name-resolution & usability audit + Swagger export | Live Demo Script & rehearsal with all 4 members | Full E2E test suite + Final soft-copy zip & `README.md` |

**Key Integration Handshakes:**
1. **Day 1 Unblock:** Member 1 pushes updated `AppDbContext` entity properties (for Users/Penalty/Invoices/Maintenance/Expenses) so Members 2, 3, and 4 compile cleanly in parallel.
2. **Phase 2 Handshake:** Member 3's `sp_Application_Approve` depends on `Available` properties from Member 2; Member 4's Maintenance flow depends on `Active` leases from Member 3.
3. **Phase 3 Handshake:** Member 1's `PenaltyService` calls Member 3's `AdminInvoiceService.AdjustInvoiceInternalAsync` when adjusting an existing Tenant invoice; Member 1's Landlord Penalty flow and Member 4's Maintenance/Order flows write to Landlord `Expenses`, immediately reflected in Member 4's Expenses screen and `sp_Landlord_GetFinancialSummary`.

---

## 6. `DB_Project.pdf` Implementation Phase Compliance & Final Deliverables Checklist

This checklist maps **100%** of the official `DB_Project.pdf` evaluation criteria (75% Implementation Phase + 5% Database Schema Report delivered with the final phase) to concrete, verifiable items inside our reduced EER scope.

| `DB_Project.pdf` Criterion | Weight | Requirement | Exact Coverage in Our App | Owner |
|---|---:|---|---|---|
| **User Support** | 5% | Multiple user types supported | 3 authenticated roles (`Tenant`, `Landlord`, `Admin`) + Public browsing | M1 |
| | | No hardcoded passwords; stored in DB; encrypted recommended | PBKDF2-HMAC-SHA512 hashed passwords via `PasswordHasher<User>` stored in `Users.Password` (plaintext fallback removed) | M1 |
| | | Individual username & password; Sign Up, Login, Logout, Change Password | Full Auth module (`RegisterPage`, `LoginPage`, Logout token revocation, `ChangePasswordPage`) | M1 |
| | | First Admin created manually & can change password; Admin creates other Admins through app | Seeded Admin changes password via `ChangePasswordPage`; `POST /api/users/admin` + `CreateUserModal` creates additional Admins & Landlords | M1 |
| **System Functionality** | 50% | Comprehensive features for all user types; NO direct DB access after completion | 102 API endpoints + 55 React screens/modals covering all 25 EER entities end-to-end | All |
| | | **At least 5 Stored Procedures used in the app (3 simple + 2 complex)** | **Exactly 5 self-contained Stored Procedures deployed via EF Core Migrations (`Update-Database`) and invoked by Backend Services** — **3 Simple** (`sp_Property_Search`, `sp_Tenant_GetInvoices`, `sp_Landlord_GetFinancialSummary`) + **2 Complex** (`sp_Application_Approve`, `sp_Maintenance_RecordCost`) | M2, M3, M4 |
| **Reporting Facility** | 10% | **At least 8 Managerial statistical reports** (numeric stats: min, max, avg, count, sum) rendered in GUI | **10 Managerial Reports (M1–M10)** computed via EF Core LINQ and rendered live in `Admin/ManagerialDashboardPage` with KPI cards & Recharts visuals | M2 (M1–M5), M3 (M6–M10) |
| | | **At least 3 Detailed statistical reports** (tabular with group-by, sorting, filtering) rendered in GUI | **4 Detailed Reports (D1–D4)** computed via EF Core LINQ and rendered live in `DataTable` with group-by, sorting, filtering & CSV export | M2 (D1), M3 (D2), M4 (D3–D4) |
| **GUI Quality** | 10% | Hide DB internals; **display Names instead of IDs** everywhere; **operation-oriented** interface | `EntitySelect` name pickers, full display DTOs (`TenantName`, `LandlordName`, `PropertyAddress`, `PackageTitle`), task-based role sidebars | M2 (Audit) + All |
| **Individual Role** | Graded Individually | Every member clearly identifies their exact implementation role | Per-member folder ownership, Git commit history & formal Workload Document | M3 (Doc) + All |
| **Final Delivery Package** | Mandatory | **(1) `ID.txt`** (team & member info) | Prepared & verified against official format | M3 |
| | | **(2) Workload Document** (items implemented by each member) | Exact mapping of Modules, Controllers, Services, SPs, EF Core logic, Reports & Pages per member | M3 |
| | | **(3) Database Schema Report (5%)** | Cover page (Cairo University SEM/CHS – team #) + corrected EER diagram + relational schema diagram (PKs, FKs, constraints) | M1 |
| | | **(4) Project Source Files + Sample Data (≥ 20 meaningful tuples in major tables)** | Clean Backend + Frontend repositories, `README.md` run instructions, verified database rebuild script | M4 |
| | | **(5) Live Demo Walkthrough** | End-to-end scripted demo showcasing all 3 roles, business rules (Direct Penalty, Ban, Invoice +/-, Landlord-only Expenses, Maintenance->Expenses), 5 SPs & 14 GUI Reports | M3 & All |

### Pre-Submission Verification Checklist
- [ ] All 4 team members can log in as Tenant, Landlord, and Admin using real PBKDF2 hashed passwords; pasting a raw DB hash string is rejected.
- [ ] Admin can create a new Admin and a new Landlord directly from the UI.
- [ ] Admin can issue a **Direct Penalty** (without a complaint) on both a Tenant (creates/adjusts Invoice) and a Landlord (records Landlord Expense) via EF Core transactions.
- [ ] Admin can **Ban** a Tenant or Landlord (temporary with `Ban_End_At` or permanent) **only if they have ≥ 1 prior non-ban `Penalty`**, atomically writing `Penalty(Type='Ban', Ban_Status='Active')` and updating `Users(Is_Banned=1, Is_Permanent_Ban, Ban_End_At)`.
- [ ] Login verifies credentials **first** (`401` on bad password), blocks permanent bans (`USER_BANNED_PERMANENT`) and active temporary bans (`USER_BANNED_TEMPORARY` showing `Ban_End_At`), and **auto-unbans expired temporary bans** both on-demand (login & `BanCheckMiddleware`) and via `BanExpiryBackgroundService`.
- [ ] Admin can **Increase** and **Decrease** a Tenant invoice cleanly via EF Core transactions with full `Penalty` audit history.
- [ ] Zero Landlord invoices and zero Tenant expenses exist anywhere in API or UI.
- [ ] Resolving a Maintenance Request (internally via Service Order or externally) automatically records the cost in Landlord `Expenses` via `sp_Maintenance_RecordCost`.
- [ ] All **5 EF Core SP Migrations** (`AddSpPropertySearch`, `AddSpTenantGetInvoices`, `AddSpLandlordGetFinancialSummary`, `AddSpApplicationApprove`, `AddSpMaintenanceRecordCost`) apply cleanly via `Update-Database`, and all **5 Stored Procedures** (3 Simple + 2 Complex) are invoked live by the Backend during the demo.
- [ ] All **10 Managerial Reports** and **4 Detailed Reports** render cleanly in React with charts, group-by, sorting, and filtering.
- [ ] Zero raw numeric IDs appear in user-facing dropdowns, tables, or cards; every menu is operation-oriented.
- [ ] Final soft copy contains `ID.txt`, Workload Document, Schema Report (with official Cairo University Cover Page), and runnable Project Source Files.

---

## 7. Phased Remaining Execution Roadmap (Batches 4–6)

1. **Batch 4 — Module 7 + SP Migration #4 (`sp_Maintenance_RecordCost`):**
   - **Backend:** `AddSpMaintenanceRecordCost` EF Core migration; `MaintenanceService` + `MaintenanceController` (Tenant lease ownership validation, Landlord start work, `resolve-internal` & `resolve-external` calling `sp_Maintenance_RecordCost` -> `Expenses`, Tenant close); `InspectionService` + `DepositSettlementService` + `InspectionsController` (1:1 move-out report, damage CRUD, `to-maintenance`, transactional `finalize` creating `Inspection Settlement` Tenant invoice when shortfall > 0). Also wire `ServiceOrderService` completion of maintenance-linked orders to `sp_Maintenance_RecordCost`.
   - **Frontend (Modular `pages/` + `services/apis/` + `types/dtos/` + `*.module.css`):** Tenant Maintenance list/create modal & Move-Out Settlement view; Landlord Maintenance Board, Resolve Maintenance modal (Internal Service Order vs. External Contractor), and Move-Out Inspection + Deposit Settlement workflow.
2. **Batch 5 — Modules 2–4 Remaining Gaps + SP Migration #5 (`sp_Property_Search`):**
   - **Backend:** `AddSpPropertySearch` migration wired into `PropertyService.GetAvailableAsync` (with multi-`amenityIds`, sorting); `GET /api/properties/districts`; `GET /api/admin/properties/flagged` + Force-Delist; Amenity `409 Conflict` delete guard; Viewing cross-tenant overlap guard & `?propertyId=` filter; `ReviewService` + `ReviewsController` (3-way Property/Landlord/Tenant reviews + eligibility checks); Co-Occupants Tenant CRUD + `1 + co-occupants <= Max_Occupants`; `LandlordTenantDirectoryService` + `LandlordTenantsController`; `LeaseLifecycleBackgroundService` (daily expiry, monthly rent invoice generation, overdue marking).
   - **Frontend (Modular `pages/` + `*.module.css`):** District dropdown + multi-amenity filter + sort on Browse Properties; Property Reviews section & Tenant `SubmitReviewModal`; `Admin/FlaggedPropertiesPage`; `Landlord/ReviewsAndRatingsPage` & `RateTenantModal`; `Landlord/TenantsDirectoryPage` & `TenantHistoryPage`; Tenant Co-Occupants interactive editor on Lease Details.
3. **Batch 6 — Module 9 (14 GUI Reports) + Senior Standards QA + Final Submission:**
   - **Backend:** `ManagerialReportServiceA` (M1–M5), `ManagerialReportServiceB` (M6–M10), `DetailedReportServiceC` (D1–D4), `ReportsController`, plus full pass verifying `CancellationToken`, pagination caps, IDOR checks, and FluentValidation across all endpoints.
   - **Frontend:** Shared `DataTable` (group-by, multi-sort, filter, CSV export), `ChartCard` (Recharts), `Admin/ManagerialDashboardPage` (M1–M10), `Admin/DetailedReportsPage` (D1, D3, D4), `Landlord/LandlordReportsPage` (D2, D3), plus `README.md`, `ID.txt`, Workload Doc, Schema Report, and Live Demo Script.

# Rental Property Management Platform — Full Engineering Plan (Backend & Frontend)

- **Tech Stack:** ASP.NET Core Web API (C# + Entity Framework Core) · React + TypeScript · SQL Server (finalized database assumed ready)
- **Team Size:** 4 Members (`Member 1`, `Member 2`, `Member 3`, `Member 4`)
- **Scope Boundary:** Strictly aligned to the 25 finalized EER entities (`Users`, `Admin`, `Landlord`, `Tenant`, `Rental_Property`, `Amenity`, `Property_Amenity`, `Property_Viewing`, `Rental_Application`, `Lease_Contract`, `Lease_Occupant`, `Invoices`, `Rent_Payment`, `Complaint`, `Penalty`, `Inspection_Report`, `Damage_Record`, `Maintenance_Request`, `Service_Package`, `Service_Order`, `Order_Item`, `Expenses`, `Property_Review`, `Landlord_Review`, `Tenant_Review`). All removed entities and their features are excluded.
- **EF Core-First Architecture:** All business validations, multi-step transactions, computed projections, and reporting queries live cleanly in **ASP.NET Core Services using EF Core**. The live database (`db86726`) contains the 25 EER tables, **4 database views** (`vw_Rental_Property_Ratings`, `vw_Landlord_Ratings`, `vw_Tenant_Ratings`, and `vw_Property_Complaint_Count`), **7 Stored Procedures** (deployed via `Database/Sync_All_Stored_Procedures.sql` and EF Core migrations — exceeding the minimum 5 required by `DB_Project.pdf`), and **3 triggers** (`TR_Maintenance_Request_Validate`, `TR_Penalty_Validate`, `TR_Users_Validate`).

---

## 1. System Scope & Core Business Rules

### 1.1 Supported User Roles
| Role | Access Entry | Core Scope |
|---|---|---|
| **Public (Unauthenticated)** | Landing & Browse pages | Search available properties, view property details/amenities/reviews, self-register as **Tenant or Landlord** (Gmail 6-digit OTP), log in |
| **Tenant** | Gmail OTP sign-up + Login | Browse properties, schedule viewings, apply/withdraw applications, view leases & manage co-occupants, view & pay invoices, report/track/close maintenance, view move-out inspection settlements, submit/delete property & landlord reviews, browse service catalog (read-only), file complaints, view own penalties/ban status |
| **Landlord** | Gmail OTP sign-up + Login | Manage properties & amenities, manage viewings, decide (approve/reject) rental applications, view current/past tenants & co-occupants, track rent payments & overdue balances, manage & resolve maintenance requests (internal service order or external repair into Expenses), manage move-out inspections & deposit settlements, place service orders from catalog, manage manual Landlord expenses & financial summary, view reviews & rate tenants, file complaints, view own penalties |
| **Admin** | Login (seeded Admin; creates other Admins via app) | Manage users & lift active bans, create **Admin** accounts (`CreateAdminModal` / `AdminCreateAdminPage`), moderate/approve/reject/force-delist property listings, view flagged properties, manage standardized amenities, browse/update/terminate active platform leases, oversee viewings & maintenance, audit invoices & payment statuses (including marking payments `Refunded`), manage complaints, impose direct or complaint-based **positive-amount** penalties (`Addition`/`Deduction`) on Tenants or Landlords (including complaint-linked `DecreaseTenantInvoice`, `LandlordExpense`, and `AddTenantInvoice`), issue & lift temporary/permanent Bans, manage service packages, view all Managerial (M1–M10) & Detailed (D1–D4) GUI reports with CSV export |

### 1.2 Non-Negotiable Business Rules Enforced in Backend & Frontend
1. **Direct or Complaint-Based Penalties (`CK_Penalty_Amount_ByType`):** Admins can penalize either a Tenant or a Landlord with **or without** an associated complaint. All `Addition` / `Deduction` penalties **strictly require `Amount >= 0.01` (`0.01..1,000,000 EGP`)**; `Amount = 0` is reserved strictly for `Ban` records.
2. **Ban as a Penalty (Strict Ban-Requires-Penalty Rule):** Admins can ban a Tenant or a Landlord (temporary with UTC `Ban_End_At` or permanent) **only if that user already has at least one existing non-ban `Penalty` record** (`Type != "Ban"`). Admins can never be banned. `Users` stores only the 3 active ban state flags (`Is_Banned`, `Ban_End_At`, `Is_Permanent_Ban`) — `Account_Status` has been removed and status (`Active` vs `Banned` / `Permanently Banned`) is derived strictly from those 3 columns using UTC (`DateTime.UtcNow` / `SYSUTCDATETIME()`), while ban metadata and history (`Reason`, `Issued_At` UTC, `Ban_End_At`, `Is_Permanent_Ban`, `Ban_Status`) live strictly in `Penalty` (`Admin_ID`, `Ban_Start_At`, `Ban_Lifted_At`, and `Ban_Lifted_By` were removed; acting Admin IDs and lift timestamps are recorded via structured `ILogger<T>` logging). Active bans block login and API calls, and expired temporary bans automatically lift both on-demand (at login / middleware) and via a scheduled background service.
3. **Tenant Invoice Adjustments (via Complaint-Linked Penalties):** There is no standalone `POST /api/admin/invoices/{id}/adjust` endpoint or modal. Tenant invoice adjustments occur exclusively through complaint-linked penalties on `POST /api/admin/penalties`:
   - `DecreaseTenantInvoice` (only when penalizing a Landlord): decreases an unpaid/partially-paid invoice of the complaint's Tenant, updating `Original_Amount`, `Adjustment_Total`, `Amount_To_Pay`, `Last_Adjusted_By`, `Last_Adjusted_At`, `Adjustment_Notes`, and `Status`.
   - `AddTenantInvoice` (only when penalizing a Tenant): creates a new `Penalty Adjustment` invoice initializing `Original_Amount = Amount` and `Adjustment_Total = 0m`.
   - `LandlordExpense` (only when penalizing a Landlord): records a read-only `Expenses` row with `Category = "Other"`.
4. **Lease Status Constraint (`CK_Lease_Contract_Status`):** Live database permits strictly `'Active'`, `'Expired'`, `'Terminated'`, and `'Renewed'` (`'Pending Termination'` is NOT supported). Early termination of an active lease is performed directly by an Admin (`PATCH /api/leases/{leaseId}/terminate`).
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
├── Database/                 # Standalone idempotent SSMS scripts (Sync_All_Stored_Procedures.sql, Drop_Users_Account_Status.sql, Migrate_Maintenance_And_Penalty_Schema.sql)
└── Rental_Property_website/
    ├── Controllers/          # 28 thin HTTP controllers grouped by module & role
    ├── Services/
    │   ├── Interfaces/       # I<Module>Service contracts
    │   ├── Implementations/  # 26 services including TokenService, LocalFileStorageService, ManagerialReportService, DetailedReportService
    │   ├── BackgroundJobs/   # BanExpiryBackgroundService, LeaseLifecycleBackgroundService, ViewingLifecycleBackgroundService, BackgroundNotificationWorker
    │   └── *.cs              # AppClock, CsvExportHelper, EmailService, LeaseLifecycleHelper, SearchQueryHelper, ViewingLifecycleHelper
    ├── Data/
    │   └── AppDbContext.cs   # EF Core context mapped to 25 EER tables, 3 rating views, 37 CHECK constraints & HasTrigger(...) declarations
    ├── Migrations/           # 16 EF Core migrations (note: 4 legacy migrations are intentionally unapplied to live db86726)
    ├── Models/               # EF Core entity classes (never returned directly from API)
    ├── DTOs/
    │   ├── Common/           # PagedResult<T>, PaginationParams
    │   └── <Module>/         # Request & Response DTOs per module
    ├── Validation/           # DataAnnotations custom attributes (ModelValidationAttributes.cs, PropertyValidationAttributes.cs)
    ├── Exceptions/           # Domain exception classes mapped to HTTP 400/403/404/409
    ├── Extensions/           # ServiceCollectionExtensions.AddApplicationServices(), ClaimsPrincipalExtensions
    ├── Options/              # Strongly-typed IOptions<T> classes
    ├── Security/             # AuthPolicies, RateLimitPolicies, TokenRevocationStore, UserAuthCache
    ├── Middleware/
    │   ├── GlobalExceptionHandler.cs  # IExceptionHandler mapping domain & SQL (50xxx/51xxx) errors -> RFC 7807 ProblemDetails
    │   └── BanCheckMiddleware.cs      # JWT jti revocation check + real-time EF Core Ban enforcement (ProblemDetails)
    └── Program.cs            # DI registration, JWT auth, CORS (exposing Content-Disposition), Swagger, InvalidModelStateResponseFactory
```

### 2.2 Cross-Cutting Backend Standards & EF Core Rules
- **Authentication & Password Security:**
  - Passwords are always hashed using ASP.NET Core `PasswordHasher<User>` (Identity V3 PBKDF2-HMAC-SHA512, 100,000 iterations). `TokenService.VerifyPassword` strictly rejects raw stored hashes (legacy plaintext fallback removed).
  - JWT Bearer tokens carry `jti`, `NameIdentifier` (`User_ID`), `Name` (`UserName`), `Email`, `Role` (`Admin` | `Landlord` | `Tenant`), and `fullName` (expiry configured via `Jwt:ExpireDays` = 7 days; no refresh tokens).
  - `POST /api/auth/logout` records the token's `jti` in `TokenRevocationStore` until its natural expiration; `BanCheckMiddleware` returns `401 TOKEN_REVOKED` for revoked tokens.
- **EF Core Ban & Account Status Enforcement (`BanCheckMiddleware` — On-Demand Auto-Unban):**
  - Runs immediately after `UseAuthentication()` and before `UseAuthorization()` (explicitly bypassing ban checks on `/api/auth/logout`).
  - Reads the caller's live ban flags from `AppDbContext.Users` (`IsBanned`, `IsPermanentBan`, `BanEndAt`) via `UserAuthCache` (30s TTL, evicted on ban/lift/expiry).
  - **On-Demand Auto-Unban:** If `user.IsBanned && !user.IsPermanentBan && user.BanEndAt <= now`, atomically restores `Users` (`IsBanned = false`, `IsPermanentBan = false`, `BanEndAt = null`), marks active `Penalty` ban rows `BanStatus = "Expired"`, evicts cache, and proceeds.
  - **Permanent / Temporary Ban:** Short-circuits with HTTP `403 Forbidden` RFC 7807 `ProblemDetails` (`application/problem+json`) containing extensions `traceId`, `code` (`USER_BANNED_PERMANENT` | `USER_BANNED_TEMPORARY`), `message`, `reason`, `isPermanent`, and `banEndAt`.
- **EF Core Transactions, Validations & Views:**
  - **4 Active Database Views:** `vw_Rental_Property_Ratings`, `vw_Landlord_Ratings`, `vw_Tenant_Ratings` (mapped in `AppDbContext`), plus `vw_Property_Complaint_Count` (queried via raw SQL in `PropertyService.GetFlaggedForAdminAsync` with EF Core LINQ fallback on SQL `208`).
  - **All multi-table mutations outside the transactional SPs, validations, and read aggregations** live in C# Services using EF Core `Database.BeginTransactionAsync()` and LINQ projections.
  - **Shared Invoice Creation Invariant:** Whenever any C# Service or SP creates a new `Invoice` entity, it initializes `OriginalAmount = AmountToPay` and `AdjustmentTotal = 0m` to satisfy `CK_Invoices_Amount_Math`.

### 2.3 Stored Procedures, Views & Migrations (Live DB: `db86726`)
The project implements **7 Stored Procedures**, **4 Database Views**, and **3 Triggers** (exceeding the `DB_Project.pdf` minimum of 5 SPs). The live idempotent programmability script is maintained at `Rental_Property_website/Database/Sync_All_Stored_Procedures.sql`.

> **Schema Alignment Note:** The repository contains 16 EF Core migrations, 4 of which (`AddLeasePendingTerminationStatus`, `AddInspectionIsFinalized`, `RemoveInvoiceAdjustmentColumns`, `AllowZeroAmountForNonFinancialPenalties`) were **not applied** to live `db86726`. Backend models, `AppDbContext.cs`, DTOs, SPs, and frontend are aligned strictly to live `db86726`.

| # | Object | Type | Inputs → Outputs / Core Behavior (`Sync_All_Stored_Procedures.sql`) |
|---|---|---|---|
| 0 | `dbo.vw_Property_Complaint_Count` | **View** | Aggregates `TotalComplaints`, `OpenComplaints` (`Open`/`In Progress`), and `LatestComplaintAt` per property (`PropertyId`, `Address`, `District`, `Price`, `Status`, `LandlordId`, `LandlordName`, `LandlordUserName`) |
| 1 | `dbo.sp_Property_Search` | **Simple SP** | `@District`, `@MinPrice`, `@MaxPrice`, `@MinRooms`, `@AmenityIDs` → Validates `@MinPrice <= @MaxPrice` (`50400`), returns `Available` properties joined with Landlord info & aggregated `Property_Review` ratings |
| 2 | `dbo.sp_Tenant_GetInvoices` | **Simple SP** | `@Tenant_ID`, `@Status`, `@Type` → Returns 13 columns (`InvoiceId`, `LeaseId`, `PropertyId`, `PropertyAddress`, `District`, `LandlordName`, `IssueDate`, `DueDate`, `Type`, `Status`, `AmountToPay`, `PaidAmount`, `BalanceDue`); payment sums/casts widened to `DECIMAL(18,2)` |
| 3 | `dbo.sp_Landlord_GetFinancialSummary` | **Simple SP** | `@Landlord_ID`, `@From_Date`, `@To_Date` → Validates date range (`50400`), uses `CONVERT(DATE, GETDATE())`, widens aggregates & `NetIncome` to `DECIMAL(18,2)` to prevent arithmetic overflow (`8115`); returns `TotalRentCollected`, `TotalOverdueBalance`, `TotalExpenses`, `NetIncome` (EF Core fallback on SQL `2812` in `LandlordExpenseService`) |
| 4 | `dbo.sp_Application_Approve` | **Complex SP** | `@Landlord_ID`, `@Application_ID`, `@Start_Date`, `@End_Date`, `@Security_Deposit`, `@Terms_And_Conditions`, `@Lease_ID OUTPUT` → `@StartedTran` + `TRY/CATCH` atomic tx: checks `lc.[Status] = N'Active'`, approves app, rejects competing pending apps, cancels scheduled viewings, creates `Active` lease, marks property `Rented`, creates initial `Security Deposit` (if > 0) & `Monthly Rent` invoices populating `Original_Amount` and `Adjustment_Total = 0` |
| 5 | `dbo.sp_Maintenance_RecordCost` | **Complex SP** | `@Req_ID`, `@Amount`, `@Description`, `@Order_ID`, `@Resolution_Method`, `@Mark_Resolved`, `@Expense_ID OUTPUT` → `@StartedTran` + `TRY/CATCH` atomic tx (`Lease_ID NOT NULL`): resolves Landlord via lease, links optional `Service_Order`, upserts Landlord `Expenses`, updates `Maintenance_Request` clamping `Resolved_Date >= Request_Date` |
| 6 | `dbo.sp_Inspection_FinalizeDeposit` | **Transactional SP** | `@Report_ID`, `@Landlord_ID`, `@Due_Days = 7` → `@StartedTran` + `TRY/CATCH` atomic tx on `Expired`/`Terminated` leases; widens `@Property_Address` to `NVARCHAR(255)` and monetary vars to `DECIMAL(18,2)` with `<= 9999999999.99` guards; inserts `Inspection Settlement` invoice (with `Original_Amount` & `Adjustment_Total = 0`) when shortfall > 0 OR inserts Landlord refund `Expenses` row (`Category = 'Other'`, clamped `Expense_Date >= Inspection_Date`) when deposit return > 0; returns **8 columns** including `RefundExpenseId` |
| 7 | `dbo.sp_Refresh_Expired_Bans` | **Transactional SP** | `@Silent = 1` → `@StartedTran` + `TRY/CATCH` UTC (`SYSUTCDATETIME()`) cleanup resetting elapsed temporary bans on `Users` and marking active `Penalty` ban rows `Expired` |

- **Error Handling & Validation:**
  - Every request DTO uses **DataAnnotations + custom attributes (`Validation/`) + `IValidatableObject`** and `Program.cs` `InvalidModelStateResponseFactory` returning RFC 7807 `ProblemDetails` with `errors: { ... }` (`400 Bad Request`).
  - `GlobalExceptionHandler` (`IExceptionHandler`) maps domain exceptions (`BadRequestException` → `400`, `ForbiddenException` → `403`, `NotFoundException` → `404`, `ConflictException` → `409`) and SQL Server errors `50000–51999` (SPs standardize on `50400`, `50403`, `50404`, `50409`; triggers use `51001–51021`) to clean ProblemDetails responses.
- **Pagination & Human-Readable Lookup Contract:**
  - `PaginationParams` binds either `page` or `pageNumber` (`MaxPageSize = 100`) and returns `PagedResult<T>`. `sortBy`/`sortDir` are supported on search (`PropertyFilterDto`) and Detailed Reports (D1–D4).
  - Every response DTO includes human-readable display fields (`tenantName`, `landlordName`, `propertyAddress`, `district`, `packageTitle`, etc.).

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
   - **Indexing, Triggers & Delete Behavior:** Maintain explicit indexes on filtered/sorted columns, `OnDelete(...)` rules preventing SQL Server multiple cascade paths, `HasTrigger(...)` on triggered tables (`Expenses`, `Invoices`, `Lease_Occupant`, `Maintenance_Request`, `Order_Item`, `Penalty`, `Rent_Payment`, `Service_Order`, `Users`), and SQL connection resilience (`ConnectTimeout = 30`, `ConnectRetryCount = 3`, `ConnectRetryInterval = 5`, `CommandTimeout(60)`).
   - **Transactions & Concurrency:** Wrap multi-step financial/state mutations in `IDbContextTransaction` or transactional Stored Procedures (`UPDLOCK, HOLDLOCK`) and guard concurrent updates.
3. **Error Handling & Observability:**
   - **Global Exception Handling:** Use centralized `IExceptionHandler` (`GlobalExceptionHandler`) returning RFC 7807 `ProblemDetails` (`application/problem+json`, mapping SQL `50xxx`/`51xxx` errors to `400`/`403`/`404`/`409`) without controller `try/catch` clutter or leaking raw exceptions/SQL internals.
   - **Structured Logging:** Use `ILogger<T>` with structured message templates and `TraceId` (never `Console.WriteLine`).
4. **Architecture, Validation & Time:**
   - **Thin Controllers & Real Validation:** Delegate all business rules to `Services/` and validate DTOs + cross-field rules using **DataAnnotations + custom attributes (`Validation/`) + `IValidatableObject`** (`InvalidModelStateResponseFactory` returning RFC 7807 `ProblemDetails` with `errors`).
   - **UTC Time Everywhere:** Use `DateTime.UtcNow` / `DateTimeOffset.UtcNow` for storage, comparisons, OTPs, token expiry, bans, penalties, and review timestamps (serialized with `AppClock.AsUtc` so JSON emits `Z`). Egypt local dates (`AppClock.LocalToday` / SQL `GETDATE()`) are used for `DATE` columns (`IssueDate`, `DueDate`, `ExpenseDate`, `RequestDate`, `ResolvedDate`).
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
All frontend modules follow a strict role-based `src/pages/` architecture with co-located `*.module.css` files and shared Light-theme CSS custom properties loaded cleanly before component modules in `main.tsx`:
```text
frontend/
├── src/
│   ├── styles.css            # Global CSS reset (:where(button)), Light theme tokens, layout & status rules
│   ├── index.css             # Semantic design tokens (skeleton, chart, spacing, typography)
│   ├── App.css               # Global .container (1400px), .statsRow, .contentGrid utilities
│   ├── assets/
│   ├── components/
│   │   ├── ApplyNowBanner.tsx, ConfirmDialog.tsx, PasswordInput.tsx, StatusBadge.tsx
│   │   ├── layout/           # Layout.tsx + Layout.module.css (max-width 1400px shell)
│   │   ├── banner/           # SubBanner.tsx + SubBanner.module.css (title, icon, actions, back link)
│   │   ├── card/             # StatCard.tsx, ChartCard.tsx (+ *.module.css)
│   │   ├── section/          # QuickInfoSection.tsx & LongSection.tsx (+ *.module.css)
│   │   ├── modal/            # BaseModal.tsx & ConfirmModal.tsx (+ *.module.css)
│   │   ├── skeleton/         # Skeleton, TableSkeleton, DetailPageSkeleton, CardGridSkeleton, ChartSkeleton, FormSkeleton, InlineSpinner
│   │   └── common/           # PageSeo, Pagination, EmptyState, ErrorState, ErrorBoundary, ToastContainer, DataTable
│   ├── constants/            # env, routes, pagination, statuses, validation, chartColors
│   ├── contexts/             # AuthContext.tsx, BanBannerContext.tsx, ToastContext.tsx, toastContextDef.ts
│   ├── hooks/                # queryClient.ts, queryKeys.ts, useAdminUsersPicker.ts, useAuthQuery.ts, useToast.ts
│   ├── pages/                # Role-based domain folders (every page paired with co-located *.module.css)
│   │   ├── landing/          # BrowsePropertiesPage, PropertyDetailsPage (+ components/)
│   │   ├── auth/             # LoginPage, RegisterPage (2-step Gmail OTP), BannedAccountPage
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
│   ├── utils/                # ErrorHandling.ts, Formatter.ts, csvExport.ts, errorMonitoring.ts, userStatus.ts, validation.ts
│   ├── layouts/              # Role Sidebar Shells (PublicLayout, TenantLayout, LandlordLayout, AdminLayout, navLinks.ts)
│   └── routes/               # AppRoutes.tsx, ProtectedRoute.tsx, LazyRoute.tsx, {public,tenant,landlord,admin}Routes.tsx
```
**Component & Styling Conventions:**
- Separate list, detail, create, and edit views inside `pages/<role>/<feature>/`, each paired with a co-located `*.module.css`.
- Compose pages with `<Layout>`, `<PageSeo>`, `<SubBanner>`, `.container` (`max-width: 1400px`), `.statsRow` (`repeat(auto-fit, minmax(250px, 1fr))`) + `<StatCard>`, `.contentGrid` (`1fr 350px`) + `<LongSection>` + `<QuickInfoSection>`, `<Pagination>`, and `<ConfirmModal>`.
- Responsive breakpoints `@media (max-width: 1024px)` and `@media (max-width: 768px)` in `*.module.css`.

### 3.2 Operation-Oriented Navigation Design (Per Role — Matches `layouts/navLinks.ts`)
Menus are organized strictly around **what users do**, never around database table names (`Profile` is accessed from the topbar user chip):
- **Public Topbar:** `Explore Properties` · `Login` · `Sign Up`
- **Tenant Sidebar:** `Explore Properties` · `My Applications` · `My Viewings` · `My Leases` · `My Reviews` · `Pay Rent & Invoices` · `Report & Track Maintenance` · `Move-Out Settlements` · `Browse Services` · `My Complaints` · `My Penalties`
- **Landlord Sidebar:** `My Properties` · `Viewing Requests` · `Applications` · `My Leases` · `My Tenants` · `Reviews & Ratings` · `Rent Payments` · `Overdue Balances` · `Property Expenses` · `Financial Summary` · `Financial Reports` · `Service Marketplace` · `My Service Orders` · `Maintenance Requests` · `Move-Out Inspections` · `My Complaints` · `My Penalties`
- **Admin Sidebar:** `Executive Dashboard` · `Detailed Reports` · `Properties` · `Flagged Properties` · `Amenities` · `Service Catalog` · `Viewings` · `Leases` · `Maintenance Oversight` · `Invoices & Payments` · `Complaints Queue` · `Penalties` · `User Bans` · `Users Directory`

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
   - CSS custom properties in `src/index.css` & `src/styles.css` power the Light theme design system (zero arbitrary hardcoded hex colors in TSX or CSS Modules).
   - Accessible `<BaseModal>` (Escape-to-close, backdrop click guard, ARIA dialog semantics), semantic `<button type="button|submit">`, `<label htmlFor>`, zero `<div onClick>`, and responsive grids at `375px` / `768px` / `1280px+`.
6. **Code Splitting, Core Web Vitals & Server Pagination:**
   - All routes in `src/routes/{publicRoutes,tenantRoutes,landlordRoutes,adminRoutes}.tsx` are `React.lazy` loaded behind `<LazyRoute>` with route-appropriate Skeleton fallbacks, plus manual Vite chunk splitting (`vite.config.ts`) and server-side `<Pagination>` across all list views.
7. **Frontend Security & Error Monitoring:** Global & route-level `<ErrorBoundary>`, zero `dangerouslySetInnerHTML`, zero secrets in `.env*`/`src/`, strict `userName` read-only lock in `ProfilePage`, and Sentry-ready `src/utils/errorMonitoring.ts`.
8. **Vitest Unit Tests & E2E Readiness:** 9 automated Vitest + Testing Library test files across `src/components/skeleton/__tests__/`, `src/hooks/__tests__/`, `src/pages/admin/users/__tests__/`, `src/schemas/__tests__/`, and `src/utils/__tests__/`, plus semantic roles and `data-testid` attributes on core flows.

---

## 4. Complete Module-by-Module Breakdown

> **Role Legend:** `P` = Public · `T` = Tenant · `L` = Landlord · `A` = Admin. All non-`P` endpoints require a valid JWT and pass `BanCheckMiddleware`.

---

### Module 0 — Foundation & Shared Infrastructure
- **Backend Components:** `Program.cs` DI & Swagger setup, `AppDbContext` aligned to live `db86726` (25 tables, 3 rating views, 37 CHECK constraints, `HasTrigger(...)`), 16 EF Core migrations + `Database/Sync_All_Stored_Procedures.sql` (7 SPs + `vw_Property_Complaint_Count`), `TokenService` (strict PBKDF2), `TokenRevocationStore`, `AuthPolicies`, `RateLimitPolicies`, `GlobalExceptionHandler`, `BanCheckMiddleware`, `PagedResult<T>` & `PaginationParams`.
- **Frontend Components:** `client.ts`, `queryClient.ts`, `AuthContext.tsx`, `ProtectedRoute.tsx`, `BanBannerContext.tsx`, `PublicLayout`, `TenantLayout`, `LandlordLayout`, `AdminLayout`, `AppRoutes.tsx`, `StatusBadge`, `ConfirmDialog`, `ConfirmModal`, `BaseModal`, `ToastProvider`, `DataTable`, `StatCard`, `ChartCard`.

---

### Module 1 — Authentication, Profile & Admin User Management

**Backend Services & Required EF Core Logic:**
- `AuthService`:
  - `RegisterAsync` → `VerifyOtpAsync` / `ResendOtpAsync`: **2-step Gmail-only OTP flow** supporting BOTH `Tenant` and `Landlord`. `POST /api/auth/register` validates `@gmail.com`, hashes password, caches pending registration in `IMemoryCache` for 10 min, sends 6-digit OTP via `EmailService`, and returns `RegisterPendingResponseDto` (no DB insert yet). `POST /api/auth/verify-otp` (max 5 attempts) creates `User` + role row atomically and returns JWT + profile. `POST /api/auth/resend-otp` enforces 60s cooldown.
  - **`LoginAsync` — 2-Step Login Ban Verification Flow:**
    1. **Step 1 — Verify Credentials FIRST:** Look up `Users` via EF Core LINQ (`.Include(u => u.Admin).Include(u => u.Landlord).Include(u => u.Tenant)`) matching username or email, and verify the password strictly against the stored PBKDF2 hash via `PasswordHasher<User>.VerifyHashedPassword` (no plaintext fallback). If the user does not exist or the password is wrong, immediately return **`401 Unauthorized`** — never reveal ban status before credentials succeed.
    2. **Step 2 — Check Ban Status AFTER Password Succeeds:** Inspect `user.IsBanned`, `user.IsPermanentBan`, and `user.BanEndAt`:
       - **Case A — Permanent Ban (`IsBanned == true && IsPermanentBan == true`):** Block login immediately with **`403 Forbidden`** (`{ code: "USER_BANNED_PERMANENT", reason: "<latest active Penalty ban Reason>", isPermanent: true }`).
       - **Case B — Active Temporary Ban (`IsBanned == true && IsPermanentBan == false && BanEndAt > now`):** Block login immediately with **`403 Forbidden`** (`{ code: "USER_BANNED_TEMPORARY", banEndAt: "<ISO timestamp>", reason: "<latest active Penalty ban Reason>", isPermanent: false }`).
       - **Case C — Expired Temporary Ban (`IsBanned == true && IsPermanentBan == false && BanEndAt <= now`):** Automatically remove the ban inside an EF Core `BeginTransactionAsync()` right before issuing the JWT:
         - Update `Users`: reset `IsBanned = false`, `IsPermanentBan = false`, `BanEndAt = null`.
         - Update the user's active ban row in `Penalty` (`Type == "Ban" && BanStatus == "Active"`): set `BanStatus = "Expired"`.
         - Commit changes, evict auth cache, and **proceed normally to issue the JWT** so the user logs in seamlessly.
    *(2-step login flow: `Users.Account_Status`, `Suspended`, `Deactivated`, and `ACCOUNT_INACTIVE` have been retired; login eligibility is governed solely by `Is_Banned`, `Is_Permanent_Ban`, and `Ban_End_At` UTC.)*
  - `Logout`: synchronous JWT `jti` revocation in `TokenRevocationStore`.
- `UserService` (replaces separate `ProfileService` / `UserManagementService` / `ChangePasswordAsync`):
  - `GetMyProfileAsync` / `GetByIdAsync` (public/optional-auth with privacy redaction) / `UpdateMyProfileAsync`: updates **`FName`, `LName`, `Phone`, `DateOfBirth`** only (`UserName` is strictly immutable).
  - `ChangePasswordAsync`: verifies current password hash, enforces `NewPassword != CurrentPassword`, updates stored hash.
  - **Admin Directory Query:** Filters and paginates `Users` by role, `isBanned`, and keyword search, projecting non-ban penalty counts.
  - `CreateAdminAsync`: creates **Admin accounts only** (`CreateAdminDto` disallows unmapped fields; Landlords self-register via Gmail OTP).
  - `PATCH /api/admin/users/{id}/status` accepts `"Active"` (transactional lift-ban) and directs `"Banned"` callers to `POST /api/admin/bans`.

**Backend Controllers & API Endpoints (`AuthController`, `UsersController`, `AdminUsersController`):**
| Method | Route | Roles | Summary |
|---|---|---|---|
| `POST` | `/api/auth/register` | P | Initiates Gmail OTP registration (Tenant or Landlord); returns `RegisterPendingResponseDto` |
| `POST` | `/api/auth/verify-otp` | P | Verifies 6-digit OTP, creates user + role row, returns JWT |
| `POST` | `/api/auth/resend-otp` | P | Resends OTP (60s cooldown) |
| `POST` | `/api/auth/login` | P | 2-step Login: strict PBKDF2 password check → Ban check → JWT |
| `POST` | `/api/auth/logout` | T,L,A | Revokes active JWT token `jti` |
| `PUT` | `/api/users/me/password` | T,L,A | Validates old password and stores new PBKDF2 hash |
| `GET` | `/api/users/me` | T,L,A | Returns current user details via EF Core projection |
| `PUT` | `/api/users/me` | T,L,A | Updates `FName`, `LName`, `Phone`, `DateOfBirth` (`UserName` immutable) |
| `GET` | `/api/users/{id}` | P,T,L,A | Public/optional-auth profile lookup with privacy redaction |
| `GET` | `/api/users` & `/api/admin/users` | A | Filter & browse users (`?role=&isBanned=&search=&page=`) with non-ban penalty counts |
| `POST` | `/api/users/admin` & `/api/admin/users/admin` | A | Creates a new **Admin** account with hashed password |
| `PATCH` | `/api/admin/users/{id}/status` | A | Accepts `"Active"` (lifts active ban transactionally) or directs `"Banned"` to `POST /api/admin/bans` |

**Frontend Pages & User Flows:**
- `LoginPage` (P): displays inline ban alert (`code`, `message`, `reason`, and expiry time for temporary bans) on `403`; `client.ts` routes already-logged-in banned users on non-`/login` pages to `BannedAccountPage`.
- `RegisterPage` (P): 2-step Gmail OTP sign-up form with Tenant/Landlord toggle.
- `ChangePasswordPage` (T,L,A): current + new + confirm password workflow.
- `ProfilePage` (T,L,A): edit personal details (`userName` read-only) and view computed full name/age/ban details.
- `BannedAccountPage` (P/T/L): permanent/temporary ban notice, `reason`, `Ban_End_At`, and logout button.
- `AdminUsersPage` (A): searchable table with Role & Ban Status filters, non-ban penalty count, and row actions (`View`, `Ban` / `Lift Ban`, `Penalty` — both Ban and Penalty lock the target user and filter complaints strictly to that user).
- `CreateAdminModal` & `AdminCreateAdminPage` (A): Admin-only account creation (no role selector).

---

### Module 2 — Property Listings, Amenities & Admin Moderation

**Backend Services & Required EF Core Logic (`PropertyService`, `AmenityService`):**
- `PropertyService` (unifies discovery, landlord CRUD, and admin moderation):
  - Searches `Available` properties via **`sp_Property_Search`** (`@District`, `@MinPrice`, `@MaxPrice`, `@MinRooms`, `@AmenityIDs`) with `?search=`, `?sortBy=rating|price_asc|price_desc|newest`, and pagination.
  - Landlord creates new property (`Pending Approval`), edits details (locks core specs while `Rented`/active lease), deletes unleased property, and transitions status (re-enabling an `Inactive` listing resubmits it to `Pending Approval` for Admin re-approval).
  - Admin lists, updates status (`PATCH /api/admin/properties/{id}/status`), approves/rejects/deletes, views flagged properties via `dbo.vw_Property_Complaint_Count` (with EF Core LINQ fallback on SQL `208`), and force-delists (blocked if property has an `Active` lease; cancels upcoming `Scheduled` viewings).
- `AmenityService`: public read + Admin paged/CRUD (409 if assigned to any property).

**Backend Controllers & API Endpoints (`PropertiesController`, `LandlordPropertiesController`, `AdminPropertiesController`, `AmenitiesController`):**
| Method | Route | Roles | Summary |
|---|---|---|---|
| `GET` | `/api/properties` | P,T,L,A | `[AllowAnonymous]` search `Available` properties via **`sp_Property_Search`** |
| `GET` | `/api/properties/districts` | P,T,L,A | Returns distinct district names for UI dropdown filters |
| `GET` | `/api/properties/{id}` | P,T,L,A | Property full details, amenities list, landlord name, rating stats |
| `GET` | `/api/landlord/properties` | L | Lists authenticated Landlord's properties with status & ratings |
| `POST` | `/api/landlord/properties` | L | Adds new property (`Status = Pending Approval`) with initial amenities |
| `PUT` | `/api/landlord/properties/{id}` | L | Updates property details (owner-only; core specs locked if rented) |
| `PATCH` | `/api/landlord/properties/{id}/status` | L | Updates property status (`Inactive` → `Pending Approval` for re-approval) |
| `PUT` | `/api/landlord/properties/{id}/amenities` | L | Assigns/replaces standardized amenities for the property |
| `DELETE` | `/api/landlord/properties/{id}` | L | Deletes an unleased property |
| `GET` | `/api/admin/properties` | A | Lists all listings with status/district/landlord filters |
| `GET` | `/api/admin/properties/flagged` | A | Lists properties ranked by complaint counts via `dbo.vw_Property_Complaint_Count` |
| `PATCH` | `/api/admin/properties/{id}/status` | A | General Admin status setter (e.g., Restore) |
| `PATCH` | `/api/admin/properties/{id}/approve` | A | Approves pending listing (`Status = Available`, records `Admin_ID`) |
| `PATCH` | `/api/admin/properties/{id}/reject` | A | Rejects pending listing (`Status = Inactive`, records `Admin_ID`) |
| `PATCH` | `/api/admin/properties/{id}/force-delist` | A | Force-delists violating/reported listing (`Inactive`) & cancels upcoming viewings |
| `DELETE` | `/api/admin/properties/{id}` | A | Deletes property (Admin moderation) |
| `GET` | `/api/amenities` & `/api/admin/amenities` | P,T,L,A / A | Lists standardized amenities (Admin endpoint is paged) |
| `POST` | `/api/amenities` & `/api/admin/amenities` | A | Creates a new standardized amenity |
| `PUT` | `/api/amenities/{id}` & `/api/admin/amenities/{id}` | A | Updates amenity name/description (max 100 chars) |
| `DELETE` | `/api/amenities/{id}` & `/api/admin/amenities/{id}` | A | Deletes unused amenity (`409` if linked to properties) |

**Frontend Pages & User Flows:**
- `BrowsePropertiesPage` (P,T): card grid with District dropdown, Min/Max price inputs, Rooms, Amenity checkboxes, and sort.
- `PropertyDetailsPage` (P,T,L,A): unit specs, Amenity badges, Landlord name & rating, Property reviews, inline `PropertyViewingForm`, and inline `PropertyApplyForm`.
- `LandlordPropertiesPage` & `LandlordPropertyFormPage` (L): list & create/edit screens.
- `AdminPropertiesPage` (A): tabbed moderation queue with `AdminPropertyInspectModal`.
- `FlaggedPropertiesPage` (A): properties ranked by total/open complaints with `Force-Delist`.
- `AdminAmenitiesPage` (A): full CRUD management screen for standardized amenities.

---

### Module 3 — Property Viewings & Three-Way Reviews

**Backend Services & Required EF Core Logic:**
- `ViewingService` (+ `ViewingLifecycleBackgroundService` running every 1 minute to auto-transition elapsed viewings): supports Tenant scheduling/updating/cancelling, Landlord outcome updates, and Admin oversight (`GetAllForAdminAsync`, `UpdateStatusAsync`).
- `ReviewService`: 3-way review upsert, **delete**, and overview queries (`GetTenantMyReviewsOverviewAsync`) using `vw_Rental_Property_Ratings`, `vw_Landlord_Ratings`, `vw_Tenant_Ratings`. All `CreatedAt` timestamps are stored in UTC and serialized with `AppClock.AsUtc` (`Z`).

**Backend Controllers & API Endpoints (`ViewingsController`, `LandlordViewingsController`, `AdminViewingsController`, `ReviewsController`):**
| Method | Route | Roles | Summary |
|---|---|---|---|
| `POST` | `/api/viewings` | T | Schedules a property viewing appointment |
| `GET` | `/api/viewings/mine` | T | Lists Tenant's upcoming & past viewings |
| `PUT` | `/api/viewings/{propertyId}/{tenantId}/{viewingDate}` | T | Updates viewing details/notes |
| `PATCH` | `/api/viewings/{propertyId}/{viewingDate}/cancel` | T | Cancels Tenant's own `Scheduled` viewing |
| `GET` | `/api/landlord/viewings` | L | Lists viewings scheduled on Landlord's properties |
| `PUT` | `/api/landlord/viewings/{propertyId}/{tenantId}/{viewingDate}` | L | Updates status (`Completed` / `No-Show` / `Cancelled`) & feedback notes |
| `GET` | `/api/admin/viewings` | A | Platform-wide viewing oversight |
| `PUT` | `/api/admin/viewings/{propertyId}/{tenantId}/{viewingDate}` | A | Admin viewing status/notes update |
| `GET` | `/api/properties/{id}/reviews` | P,T,L,A | Lists reviews & average rating for a property |
| `GET` | `/api/reviews/tenant/mine` | T | Tenant review overview & eligible targets |
| `POST` | `/api/reviews/property` | T | Submits or updates Tenant's rating for a rented property |
| `DELETE` | `/api/reviews/property/{propertyId}` | T | Deletes Tenant's property review |
| `POST` | `/api/reviews/landlord` | T | Submits or updates Tenant's rating for a Landlord |
| `DELETE` | `/api/reviews/landlord/{landlordId}` | T | Deletes Tenant's landlord review |
| `GET` | `/api/landlord/reviews` | L | Landlord reviews dashboard |
| `POST` | `/api/reviews/tenant` | L | Submits or updates Landlord's rating for a Tenant |
| `DELETE` | `/api/reviews/tenant/{tenantId}` | L | Deletes Landlord's tenant review |
| `GET` | `/api/landlord/tenants/{tenantId}/reviews` | L | Views a Tenant's aggregate rating & reviews (permits applicants & viewers) |

**Frontend Pages & User Flows:**
- Inline `PropertyViewingForm` on `PropertyDetailsPage` (T).
- `TenantViewingsPage` (T), `LandlordViewingsPage` (L), `AdminViewingsPage` (A).
- `TenantReviewsPage` (T) & `SubmitReviewModal` (T).
- `LandlordReviewsPage` (L) & `RateTenantModal` (L).

---

### Module 4 — Rental Applications, Lease Contracts & Co-Occupants

**Backend Services & Required EF Core Logic:**
- `ApplicationService`:
  - `SubmitApplicationAsync` (Tenant): checks property is `Available`, `Move_In_Date >= today`, prevents duplicate `Pending` application by the same Tenant on the same Property, snapshots `Monthly_Rent` from property price.
  - `CancelApplicationAsync` (Tenant): marks `Pending` application as `Withdrawn`.
  - **EF Core SP Migration (`AddSpApplicationApprove`):** Member 3 authors the empty EF Core Migration deploying **`sp_Application_Approve`** (Complex SP #1) via `migrationBuilder.Sql(...)`.
  - `ApproveApplicationAsync` (Landlord): invokes **`sp_Application_Approve`** via EF Core (`ExecuteSqlRawAsync` with `@Lease_ID OUTPUT` parameter) to atomically validate Landlord ownership / `Pending` application / `Available` property, approve the application, auto-reject competing pending applications on the same property, create an `Active` `Lease_Contract`, set property status to `Rented`, and generate initial `Security Deposit` (if > 0) and first `Monthly Rent` invoices for the Tenant.
  - `RejectApplicationAsync` (Landlord): marks `Pending` application as `Rejected` with optional reason in `Notes`.
- `LeaseService` (includes co-occupants management — no separate `OccupantService`):
  - Tenants and Landlords view their own leases via `GET /api/leases/mine`.
  - Allowed statuses strictly follow `CK_Lease_Contract_Status` (`Active`, `Expired`, `Terminated`, `Renewed` — NO `'Pending Termination'`). Early termination is performed directly by **Admin** (`PATCH /api/leases/{leaseId}/terminate`). No lease renewal endpoint exists.
  - Admin updates `StartDate`, `EndDate` (`>= today`), `SecurityDeposit`, and `TermsAndConditions` (max 1000 chars) on `Active` leases via `PUT /api/admin/leases/{leaseId}` (does not mutate `Status`).
  - Co-occupants (`POST/PUT/DELETE /api/leases/{leaseId}/occupants`) are editable by **Tenant, Landlord, and Admin** on `Active` leases; allowed relationships: `Spouse`, `Child`, `Son`, `Daughter`, `Sibling`, `Parent`; DOB bounded `1900-01-01..today`.
  - *(Note: legacy `request-termination`, `cancel-termination-request`, `approve-termination`, and `reject-termination` endpoints exist in controllers, but `RequestTerminationAsync` rejects `'Pending Termination'` with HTTP 400 to comply with live `CK_Lease_Contract_Status`; UI removes those dead buttons/filters.)*
- `LandlordTenantDirectoryService`: lists Landlord's current & past Tenants (detail endpoint requires a prior lease with that Landlord; `CreatedAt` on reviews serialized as UTC `Z`).
- `LeaseLifecycleBackgroundService`: runs **every 1 hour** — expires elapsed leases, frees properties, generates monthly rent invoices (setting `OriginalAmount` & `AdjustmentTotal = 0`), marks overdue invoices, and calls `sp_Refresh_Expired_Bans` (with EF Core fallback).

**Backend Controllers & API Endpoints (`ApplicationsController`, `LandlordApplicationsController`, `LeasesController`, `AdminLeasesController`, `LandlordTenantsController`):**
| Method | Route | Roles | Summary |
|---|---|---|---|
| `POST` | `/api/applications` | T | Submits a formal rental application (`Move_In_Date`, `Notes`) |
| `GET` | `/api/applications/mine` | T | Lists Tenant's applications with Property Address & Status |
| `PUT` / `PATCH` | `/api/applications/{id}/cancel` | T | Withdraws a `Pending` application |
| `GET` | `/api/landlord/applications` | L | Lists incoming applications (`?status=Pending|Approved|Rejected&propertyId=`) |
| `PUT` | `/api/landlord/applications/{id}/decide` | L | Approves (via **`sp_Application_Approve`**) or rejects a `Pending` application (`DecideApplicationDto`) |
| `GET` | `/api/leases/mine` | T,L | Lists authenticated Tenant's or Landlord's leases |
| `GET` | `/api/leases/{leaseId}` | T,L,A | Full lease details (property, parties, terms, deposit, occupants) |
| `PATCH` | `/api/leases/{leaseId}/terminate` | A | Directly terminates an active lease and restores property availability |
| `GET` | `/api/admin/leases` | A | Browses/filters all leases platform-wide (`?status=Active|Expired|Terminated|Renewed&district=&q=`) |
| `PUT` | `/api/admin/leases/{leaseId}` | A | Admin updates lease dates, deposit, or terms (max 1000 chars) on `Active` leases |
| `GET` | `/api/leases/{leaseId}/occupants` | T,L,A | Lists registered co-occupants (computed FullName & Age) |
| `POST` | `/api/leases/{leaseId}/occupants` | T,L,A | Adds a co-occupant (enforces `Max_Occupants`) |
| `PUT` | `/api/leases/{leaseId}/occupants/{occupantNo}` | T,L,A | Updates co-occupant details |
| `DELETE` | `/api/leases/{leaseId}/occupants/{occupantNo}` | T,L,A | Removes a co-occupant |
| `GET` | `/api/landlord/tenants` | L | Lists Landlord's current & past tenants (`?filter=current|past|all`) |
| `GET` | `/api/landlord/tenants/{tenantId}` | L | Detailed tenant profile, rental history, co-occupants & rating (leased tenants only) |

**Frontend Pages & User Flows:**
- Inline `PropertyApplyForm` on `PropertyDetailsPage` (T) & `TenantApplicationsPage` (T).
- Shared `pages/shared/leases/LeasesListPage.tsx` & `LeaseDetailsPage.tsx` (T,L,A) with `LeaseAdminEditModal` (A) and interactive `LeaseCoOccupantsSection` (T,L,A). Move-Out Inspection/Settlement links appear only on `Expired`/`Terminated` leases.
- `LandlordApplicationsPage` (L — filters `Pending`/`Approved`/`Rejected`; links `Approved` applicants to `/landlord/tenants/:id` and `Pending`/`Rejected` applicants to `/users/:id`).
- `LandlordTenantsPage` & `LandlordTenantHistoryPage` (L).

---

### Module 5 — Tenant Billing, Rent Payments & Admin Invoice Adjustments (Tenant-Only Invoices)

**Backend Services & Required EF Core Logic:**
- `TenantInvoiceService`:
  - **EF Core SP Migration (`AddSpTenantGetInvoices`):** Member 3 authors the empty EF Core Migration deploying **`sp_Tenant_GetInvoices`** (Simple SP #2) via `migrationBuilder.Sql(...)`.
  - Fetches Tenant invoices by invoking **`sp_Tenant_GetInvoices`** via EF Core (`@Tenant_ID`, optional `@Status`, `@Type`), returning 13 fields (`AmountToPay`, `PaidAmount`, `BalanceDue`, Property Address, Landlord Name, etc.). Note: `OriginalAmount`, `AdjustmentTotal`, and `AdjustmentNotes` are maintained in SQL (`dbo.Invoices`) by `PenaltyService` (`DecreaseTenantInvoice`) and `sp_Application_Approve` / `sp_Inspection_FinalizeDeposit`, though they are not currently projected in `TenantInvoiceItemDto` / `InvoiceDetailDto` / `AdminInvoiceItemDto`.
- `PaymentService`:
  - `PayInvoiceAsync` (Tenant): runs inside `BeginTransactionAsync`; validates invoice belongs to caller, status is `Unpaid` / `Partially Paid` / `Overdue`, `AmountPaid > 0` and `<= BalanceDue`; inserts `Rent_Payment` (`Status = "Completed"`); updates invoice status.
  - `GetLandlordPaymentsAsync` & `GetLandlordOverdueAsync` (Landlord): read-only projections of completed payments and overdue Tenant balances.
- `AdminInvoiceService`:
  - `GetAllInvoicesAsync` (Admin): filters platform invoices by `status`, `type`, `district`, `tenantId`, `leaseId`, and `search`.
  - `UpdateInvoiceStatusAsync` (Admin): verifies/cancels unpaid invoices cleanly.
  - `MarkPaymentRefundedAsync` (Admin): marks a `Completed` `Rent_Payment` as `Refunded` and recalculates invoice status.
  - *(Note: Standalone `AdjustInvoiceAsync` / `POST /api/admin/invoices/{id}/adjust` was removed; Tenant invoice increases/decreases happen through complaint-linked Penalties on `POST /api/admin/penalties`.)*

**Backend Controllers & API Endpoints (`InvoicesController`, `PaymentsController`, `AdminInvoicesController`):**
| Method | Route | Roles | Summary |
|---|---|---|---|
| `GET` | `/api/invoices/mine` | T | Lists authenticated Tenant's invoices (`?status=&type=`) via **`sp_Tenant_GetInvoices`** |
| `GET` | `/api/invoices/{id}` | T,L,A | Invoice detail: amount, payments, balance due, linked penalties |
| `POST` | `/api/invoices/{id}/pay` | T | Processes payment (`AmountPaid`, `Method`) and updates invoice status |
| `GET` | `/api/landlord/payments` | L | Lists rent payments received on Landlord's properties |
| `GET` | `/api/landlord/overdue` | L | Lists overdue Tenant invoices & remaining balances for Landlord's properties |
| `GET` | `/api/admin/invoices` | A | Platform-wide invoice audit (`?status=&type=&district=&tenantId=&leaseId=&search=`) |
| `PATCH` | `/api/admin/invoices/{id}/status` | A | Admin status verification / cancellation |
| `PATCH` | `/api/admin/payments/{paymentId}/refund` | A | Marks a completed payment as `Refunded` and recalculates invoice status |

**Frontend Pages & User Flows:**
- `MyInvoicesPage` & `InvoiceDetailsAndPayModal` (T): summary KPIs, filterable invoice list, itemized breakdown, payment method selector, clamped `Pay Full Balance` button (`<= 1,000,000 EGP`).
- `LandlordPaymentsPage` (L): shared component rendering `view="payments"` (`/landlord/payments`) and `view="overdue"` (`/landlord/overdue`).
- `AdminInvoicesAuditPage` & `AdminInvoiceDetailModal` (A): searchable table of Tenant invoices, `Cancel` action, payment history with `Mark Refunded`, and linked penalties.

---

### Module 6 — Complaints, Direct/Complaint Penalties & User Bans (Admin Governance)

**Backend Services & Required EF Core Logic:**
- `ComplaintService`:
  - Tenant or Landlord files a complaint linked to one of their own leases (`Filed_By` derived strictly from authenticated role).
  - Admin filters complaints by status (`Open`, `In Progress`, `Resolved`, `Dismissed`), assigns themselves (`In Progress`), and resolves/dismisses them (`Resolved_At` stamped).
- `PenaltyService` (`CreatePenaltyAsync`):
  - Executes inside `Database.BeginTransactionAsync()` supporting **Direct (no complaint)** and **Complaint-linked** penalties on either a Tenant or Landlord.
  - **Enforces `CK_Penalty_Amount_ByType`:** `Amount` MUST be `0.01..1,000,000 EGP` for all `Addition`/`Deduction` penalties (`Amount = 0` is strictly reserved for `Ban` records).
  - **Direct (no complaint):** `InvoiceAction` MUST be `"None"`. For a **Tenant**, inserts a standalone `Penalty` row (`InvoiceId = null`). For a **Landlord**, inserts a `Penalty` row (`InvoiceId = null`), and if `Type == "Addition"`, inserts an `Expenses` row (`Category = "Penalty"`).
  - **Complaint-linked** (blocked if complaint is `Resolved`; recipient must be a participant on the complaint's lease):
    1. `"None"`: records penalty linked to complaint without creating/modifying any invoice or expense.
    2. `"DecreaseTenantInvoice"` (**Landlord target only**): forces `Type = "Deduction"`, reduces an unpaid/partially-paid invoice of the complaint's Tenant (`OriginalAmount`, `AdjustmentTotal`, `AmountToPay`, `LastAdjustedBy`, `LastAdjustedAt`, `AdjustmentNotes`, `Status`), keeps `Penalty.InvoiceId = null`, creates no Landlord Expense.
    3. `"LandlordExpense"` (**Landlord target only**): forces `Type = "Addition"`, inserts a read-only Landlord `Expenses` row with **`Category = "Other"`** linked via `PenaltyId`.
    4. `"AddTenantInvoice"` (**Tenant target only**): forces `Type = "Addition"`, creates a new `Penalty Adjustment` invoice (`OriginalAmount = Amount, AdjustmentTotal = 0m`) and links `Penalty.InvoiceId`.
- `BanService` (`IssueBanAsync` / `LiftBanAsync`):
  - Enforces **Ban-Requires-Penalty** prerequisite (`Type != "Ban"`), blocks banning Admins, blocks banning from `Resolved` complaints, blocks overlapping active bans (`409`), enforces UTC future `BanEndAt` for temporary bans, updates `Users` + `Penalty`, evicts `UserAuthCache`, and queues email notifications via `IBackgroundNotificationQueue`.

**Backend Controllers & API Endpoints (`ComplaintsController`, `PenaltiesController`, `BansController`):**
| Method | Route | Roles | Summary |
|---|---|---|---|
| `POST` | `/api/complaints` | T,L | Files a complaint on a lease the caller participates in |
| `GET` | `/api/complaints/mine` | T,L | Lists caller's complaints (`?direction=FiledByMe|FiledAgainstMe&page=&pageSize=`) |
| `GET` | `/api/complaints/my-leases` | T,L | Lists eligible leases for filing a complaint |
| `GET` | `/api/admin/complaints` | A | Lists all complaints (`?status=&filedBy=&district=&search=&involvedUserId=`) |
| `PATCH` | `/api/admin/complaints/{id}/status` | A | Updates complaint status (`In Progress`, `Resolved`, `Dismissed`) and assigns `Admin_ID` |
| `POST` | `/api/admin/penalties` | A | Imposes Direct or Complaint-based penalty (`Addition`/`Deduction`, `Amount >= 0.01`) |
| `GET` | `/api/admin/penalties` | A | Lists all penalties (`?recipientRole=&type=&source=Direct|Complaint&search=`) |
| `GET` | `/api/admin/penalties/tenant-targets/{tenantId}` | A | Lists unpaid Tenant invoices/leases for complaint-linked penalty actions |
| `GET` | `/api/penalties/mine` | T,L | Lists authenticated user's received penalties (financial & ban history) |
| `POST` | `/api/admin/bans` | A | Bans a Tenant or Landlord (Temporary UTC ISO / Permanent; optional `ComplaintId`) |
| `GET` | `/api/admin/bans` | A | Lists active bans (`?activeOnly=true`) and historical ban records |
| `PATCH` | `/api/admin/bans/{userId}/lift` | A | Lifts an active ban early via EF Core transaction |

**Frontend Pages & User Flows:**
- `FileComplaintModal` (T,L) & shared `MyComplaintsAndPenaltiesPage.tsx` (T,L — `view="complaints" | "penalties"` with server-side `FiledByMe` / `FiledAgainstMe` tab pagination).
- `AdminComplaintsPage` / `ComplaintQueueCard` (A): status transitions + `Impose Penalty` & `Ban User` shortcuts.
- `AdminPenaltiesPage` & `IssuePenaltyModal` (A): locked target user when opened from User Directory; user-scoped complaint dropdown; Direct mode always requires `Amount >= 0.01` (`Addition`/`Deduction`); Complaint-linked mode offers `Penalty with Financial Action` vs `Penalty Record Only` (both requiring `Amount >= 0.01`).
- `AdminBansPage` & `IssueBanModal` (A): locked target user when opened from User Directory; user-scoped complaint dropdown; prior non-ban penalty prerequisite enforcement; UTC ISO serialization for temporary ban expiry (`banEndAt`).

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
  - `CreateReportAsync` (Landlord): creates one move-out `Inspection_Report` per `Expired`/`Terminated` `Lease_Contract` (1:1).
  - `AddDamageAsync` / `UpdateDamageAsync` / `DeleteDamageAsync` (Landlord): edits `Damage_Record` rows while unfinalized. Because live `Inspection_Report` has NO `Is_Finalized` column, `IsFinalized` is derived from `InvoiceId != null || HasDepositRefundExpenseAsync(...)` (matching `Expenses` with `Category = 'Other'` and prefix `"Security Deposit Refund (Move-Out Inspection): {Address} — Deposit "`).
  - `ConvertDamageToMaintenanceAsync` (Landlord): converts a `Damage_Record` into a linked `Maintenance_Request`.
- `DepositSettlementService`:
  - Invokes **`dbo.sp_Inspection_FinalizeDeposit`** on `Expired`/`Terminated` leases. If `BalanceBilledToTenant > 0`, inserts an `Inspection Settlement` Tenant `Invoice` (initializing `Original_Amount` & `Adjustment_Total = 0`) and stamps `Inspection_Report.Invoice_ID`. If `DepositToReturnToTenant > 0`, inserts a read-only Landlord `Expenses` row (`Category = 'Other'`). Returns 8 fields including `RefundExpenseId` & `RefundExpenseCreated`.

**Backend Controllers & API Endpoints (`MaintenanceController`, `InspectionsController`):**
| Method | Route | Roles | Summary |
|---|---|---|---|
| `GET` | `/api/maintenance/my-leases` | T | Lists active leases eligible for maintenance requests |
| `POST` | `/api/maintenance` | T | Reports a maintenance issue on Tenant's active lease |
| `GET` | `/api/maintenance/mine` | T | Lists Tenant's maintenance requests & repair status |
| `GET` | `/api/maintenance/{id}` | T,L,A | Detailed view of a maintenance request |
| `PATCH` | `/api/maintenance/{id}/close` | T | Confirms resolved repair and sets status to `Closed` |
| `GET` | `/api/landlord/maintenance` | L | Lists maintenance requests & costs across Landlord's properties |
| `GET` | `/api/landlord/maintenance/service-orders` | L | Lists linkable service orders for internal resolution |
| `PATCH` | `/api/landlord/maintenance/{id}` | L | Updates maintenance request details/status |
| `PATCH` | `/api/landlord/maintenance/{id}/start` | L | Moves request to `In Progress` (+ optional `EstimatedCost`) |
| `POST` | `/api/landlord/maintenance/{id}/resolve-internal` | L | Links `ServiceOrderId` and records Landlord Expense via **`sp_Maintenance_RecordCost`** |
| `POST` | `/api/landlord/maintenance/{id}/resolve-external` | L | Records external repair cost directly into Landlord `Expenses` via **`sp_Maintenance_RecordCost`** |
| `GET` | `/api/admin/maintenance` | A | Admin oversight list (supports partial substring `?district=`) |
| `GET` | `/api/landlord/inspections/eligible-leases` | L | Lists `Expired`/`Terminated` leases without an inspection report |
| `GET` | `/api/landlord/inspections` | L | Lists Landlord's inspection reports |
| `POST` | `/api/landlord/inspections` | L | Creates a move-out inspection report for an ended lease |
| `GET` | `/api/tenant/inspections` | T | Lists Tenant's move-out inspection settlements |
| `GET` | `/api/inspections/{reportId}` | T,L,A | Retrieves inspection report by `reportId` |
| `GET` | `/api/inspections/lease/{leaseId}` | T,L,A | Retrieves inspection report by `leaseId` |
| `POST` | `/api/landlord/inspections/{reportId}/damages` | L | Adds an itemized damage record (`Description`, `Cost`) |
| `PUT` | `/api/landlord/inspections/{reportId}/damages/{itemNo}` | L | Updates an itemized damage record (before settlement) |
| `DELETE` | `/api/landlord/inspections/{reportId}/damages/{itemNo}` | L | Removes a damage record (before settlement / if not converted) |
| `POST` | `/api/landlord/inspections/{reportId}/damages/{itemNo}/to-maintenance` | L | Converts a damage item into a `Maintenance_Request` |
| `POST` | `/api/landlord/inspections/{reportId}/finalize` | L | Finalizes move-out deposit settlement via **`sp_Inspection_FinalizeDeposit`** |

**Frontend Pages & User Flows (Multi-page architecture):**
- Tenant Maintenance: `TenantMaintenanceListPage`, `TenantMaintenanceCreatePage`, `TenantMaintenanceDetailPage`.
- Landlord Maintenance: `LandlordMaintenanceListPage`, `LandlordMaintenanceDetailPage` (inline `MaintenanceResolutionPanel` & `MaintenanceStatusForm`).
- Admin Maintenance: `AdminMaintenanceListPage` (`/admin/maintenance`).
- Landlord Inspections: `LandlordInspectionsListPage`, `LandlordInspectionCreatePage`, `LandlordInspectionDetailPage`.
- Tenant Inspections: `TenantInspectionsListPage`, `TenantInspectionDetailPage` (clearly distinguishes `Unpaid` shortfall invoices vs `Deposit Refunded` / `Settled`).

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
  - Allows logging, editing, and deleting manual expenses (`Category = "Other"` with null FKs and NOT matching `DepositRefundDescriptionPrefix`; system-generated `Maintenance`, `Service Order`, `Penalty`, deposit-refund, and complaint-linked penalty expenses are read-only).
  - Invokes **`sp_Landlord_GetFinancialSummary`** via EF Core (with EF Core fallback on SQL `2812`) for top-level Rent Collected / Overdue / Total Expenses / Net Income, combined with EF Core `.GroupBy(e => e.Category)` stats.

**Backend Controllers & API Endpoints (`ServiceCatalogController`, `ServiceOrdersController`, `LandlordExpensesController`):**
| Method | Route | Roles | Summary |
|---|---|---|---|
| `GET` | `/api/catalog` | T,L,A | Lists active `Service_Package` offerings (`?category=&q=`) |
| `GET` | `/api/admin/catalog` | A | Lists all catalog packages (`?isActive=` supported) |
| `POST` | `/api/admin/catalog` | A | Creates a new `Service_Package` (`Admin_ID` stamped) |
| `PUT` | `/api/admin/catalog/{id}` | A | Updates package title, category, description, estimated time, price |
| `PATCH` | `/api/admin/catalog/{id}/toggle` | A | Activates or deactivates a catalog package |
| `GET` | `/api/landlord/orders/maintenance-options` | L | Lists linkable maintenance requests for checkout |
| `POST` | `/api/landlord/orders` | L | Places a `Service_Order` with `items[]` and optional `maintenanceReqId` |
| `GET` | `/api/landlord/orders` | L | Lists Landlord's service orders with items & EF Core computed `TotalAmount` |
| `GET` | `/api/landlord/orders/{id}` | L,A | Order details, line items, linked maintenance request (if any) |
| `PATCH` | `/api/landlord/orders/{id}/status` | L,A | Advances status (`Confirmed`/`In Progress`/`Completed`/`Cancelled`); auto-logs Expense on `Completed` |
| `GET` | `/api/landlord/expenses` | L | Lists Landlord-only expenses (`?category=&from=&to=`) |
| `POST` | `/api/landlord/expenses` | L | Logs a manual Landlord property expense (`Category = Other`) |
| `PUT` | `/api/landlord/expenses/{id}` | L | Updates a manual (`Other`) expense |
| `DELETE` | `/api/landlord/expenses/{id}` | L | Deletes a manual (`Other`) expense |
| `GET` | `/api/landlord/finance/summary` | L | Calls **`sp_Landlord_GetFinancialSummary`** (`DECIMAL(18,2)`) + EF Core category breakdown |

**Frontend Pages & User Flows:**
- `AdminServiceCatalogPage` (A), `LandlordServiceMarketplacePage` (L), `LandlordServiceOrdersPage` (L), `TenantBrowseServicesPage` (T), `LandlordExpensesPage` (L), `LandlordFinancialSummaryPage` (L).

---

### Module 9 — GUI Analytics & Statistical Reporting (10 Managerial + 4 Detailed Reports)

All reports are computed live via **EF Core LINQ projections & aggregations** over the 25 base tables (plus the 3 rating views for M5 and `sp_Landlord_GetFinancialSummary` for D2), support **server-side CSV export (`?format=csv`)**, and render directly in the React GUI using `StatCard`, `ChartCard` (Recharts), and `DataTable`.

**Backend Services (`ManagerialReportService`, `DetailedReportService`) & Endpoints (`ReportsController`):**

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
| **D1** | `/api/admin/reports/detailed/district-invoices` | A | EF Core LINQ grouped by `District` → `Invoice Status` → `Invoice Type`; Invoice Count, `BilledTotal`, `PaidTotal`, `BalanceDue`; sortable, filterable & CSV exportable |
| **D2** | `/api/landlord/reports/detailed/property-statement` | L | EF Core LINQ grouped by `Property Address` → `Year-Month`; Rent Collected, Maintenance Expenses, Service Order Expenses, Penalty/Other Expenses, Net Cash Flow; filterable by date range & property |
| **D3** | `/api/reports/detailed/maintenance-audit` | L,A | Scoped to own properties for `L` / all properties for `A`; EF Core LINQ grouped by `Property Address` → `Status`; Tenant Name, Request Date, Resolved Date, Resolution Days, Method, Estimated Cost, Actual Cost, Recorded Expense |
| **D4** | `/api/admin/reports/detailed/governance-ledger` | A | EF Core LINQ grouped by `Recipient Role` → `Penalty Type` (`Addition`, `Deduction`, `Ban`) → `Source` (`Direct`, `Complaint`); Recipient Name, Reason, Amount or Ban Period Summary, Status, Issued Date, Property Address |

**Frontend Pages:**
- `AdminManagerialReportsPage` (A): executive dashboard (M1–M10) with refresh, date filters, and server-side CSV export.
- `AdminDetailedReportsPage` (A): tabbed report studio (`District Invoices D1`, `Maintenance Audit D3`, `Governance Ledger D4`) with group-by toggles, sorting, search filters, and CSV export.
- `LandlordReportsPage` (L): Landlord financial KPIs + tabbed detailed tables (`Property Statement D2`, `Maintenance Audit D3`) with date-range filters and CSV export.

---

## 5. Equal Work Distribution Across 4 Team Members

### 5.1 Balanced Workload Matrix
Every member owns a strictly equal vertical slice combining **Backend Controllers + EF Core Services/Transactions/Validations + SP Integration + React Pages + Final Submission Deliverables**.

> **Current Implementation Inventory:** Across the implemented repo, there are **28 controllers (145 action methods / 149 `[Http*]` route bindings)**, **31 backend services & background workers** (`26` in `Services/Implementations/`, `EmailService`, `4` hosted services in `Services/BackgroundJobs/`), **16 EF Core migrations + `Database/Sync_All_Stored_Procedures.sql`** deploying **7 Stored Procedures, 4 Database Views, and 3 Triggers**, and **54 `*Page.tsx` + 12 `*Modal.tsx` frontend components (66 screens/modals)**. DI is registered centrally in `Extensions/ServiceCollectionExtensions.AddApplicationServices()`, and routes are organized by role in `frontend/src/routes/{publicRoutes,tenantRoutes,landlordRoutes,adminRoutes}.tsx`.

| Metric | Member 1 | Member 2 | Member 3 | Member 4 | Total |
|---|---:|---:|---:|---:|---:|
| **Owned Modules** | M0 (Core Shell) + M1 + M6 | M2 + M3 + M9 (M1–M5, D1) | M4 + M5 + M9 (M6–M10, D2) | M7 + M8 + M9 (D3, D4) | 10 |
| **API Endpoints (Implemented)** | Auth, Users, AdminUsers, Complaints, Penalties, Bans | Properties, Landlord/AdminProperties, Amenities, Viewings, Landlord/AdminViewings, Reviews, Reports M1–M5/D1 | Applications, LandlordApplications, Leases, AdminLeases, LandlordTenants, Invoices, Payments, AdminInvoices, Reports M6–M10/D2 | Maintenance, Inspections, ServiceCatalog, ServiceOrders, LandlordExpenses, Reports D3/D4 | **145 actions / 149 routes (28 controllers)** |
| **Backend Services / Jobs** | `Auth`, `User`, `Token`, `Complaint`, `Penalty`, `Ban`, `BanExpiryJob`, `NotificationWorker` | `Property`, `Amenity`, `Viewing`, `ViewingJob`, `Review`, `ManagerialReportService` (M1–M5) | `Application`, `Lease`, `LandlordTenantDirectory`, `LeaseJob`, `TenantInvoice`, `Payment`, `AdminInvoice`, `ManagerialReportService` (M6–M10) | `Maintenance`, `Inspection`, `DepositSettlement`, `ServiceCatalog`, `ServiceOrder`, `LandlordExpense`, `DetailedReportService` (D1–D4) | **31 services/jobs** |
| **Stored Procedures / Views** | `sp_Refresh_Expired_Bans` | `sp_Property_Search` + `vw_Property_Complaint_Count` + 3 Rating Views | `sp_Tenant_GetInvoices` + `sp_Application_Approve` | `sp_Landlord_GetFinancialSummary` + `sp_Maintenance_RecordCost` + `sp_Inspection_FinalizeDeposit` | **7 SPs + 4 Views + 3 Triggers** |
| **Frontend Pages / Modals** | Auth, Profile, Admin Users, Complaints, Penalties, Bans | Landing, Properties, Amenities, Viewings, Reviews, Admin Reports (M1–M5, D1) | Applications, Shared Leases, Tenants, Invoices, Payments, Landlord Reports (D2), Admin Reports (M6–M10) | Maintenance, Inspections, Marketplace, Orders, Expenses, Admin Detailed Reports (D3, D4), Landlord Reports (D3) | **54 pages + 12 modals** |
| **Submission Deliverables** | Schema Report + Cover Page Template | GUI Usability Audit (Zero IDs) + Swagger/API Docs | `ID.txt` + Workload Document + Demo Script | E2E Integration Testing + Final Submission Package & README | **Balanced** |

---

### 5.2 Per-Member Ownership & Git Conflict-Free Folder Boundaries

#### Member 1 — Core Foundation, Security, User Control & Admin Governance
- **Backend Ownership:**
  - Core Shell: `Program.cs`, `AppDbContext.cs` (aligned strictly to live `db86726`), `Extensions/ServiceCollectionExtensions.cs`, `Services/Implementations/TokenService.cs` (strict PBKDF2), `Security/*`, `Middleware/{GlobalExceptionHandler,BanCheckMiddleware}.cs`, `DTOs/Common/*`
  - Controllers: `AuthController`, `UsersController`, `AdminUsersController`, `ComplaintsController`, `PenaltiesController`, `BansController`
  - Services: `AuthService`, `UserService`, `TokenService`, `ComplaintService`, `PenaltyService`, `BanService`, `BanExpiryBackgroundService`, `BackgroundNotificationWorker`
  - **Key EF Core Tasks:** 2-step `LoginAsync` (credentials first → Permanent/Temporary ban block → on-demand auto-unban of expired temporary bans → JWT); `BanCheckMiddleware` (JWT `jti` revocation + 3-column `Users` check + on-demand auto-unban); `UserService` (`FName`/`LName`/`Phone`/`DOB` updates, immutable `UserName`, Admin-only creation); `PenaltyService.CreatePenaltyAsync` transaction (Direct or Complaint, enforcing `Amount >= 0.01`, Tenant invoice vs. Landlord Expense); `BanService.IssueBanAsync` (strict **Ban-Requires-Penalty** prerequisite, block banning Admins, block overlapping active bans, atomic `Penalty` ban insert + 3-column `Users` update) & `LiftBanAsync`; `BanExpiryBackgroundService` scheduled auto-unban job.
- **Frontend Ownership:**
  - Shell: `src/services/apis/client.ts`, `src/contexts/*`, `src/layouts/*`, `src/components/{StatusBadge,ConfirmDialog,ToastContainer}.tsx`, `src/components/modal/BaseModal.tsx`
  - Pages: `src/pages/auth/*` (including Permanent vs. Temporary `Ban_End_At` login banners), `src/pages/shared/{profile,complaints}/*`, `src/pages/admin/{users,complaints,penalties,bans}/*` (including `IssueBanModal` & `IssuePenaltyModal` with locked target user and user-scoped complaint dropdown)
- **Submission Deliverables:** Final Database Schema Report (corrected EER diagram + relational schema diagram with PKs, FKs, and constraints) + Cairo University Cover Page template for all reports.

#### Member 2 — Property Discovery, Moderation, Amenities, Viewings, Reviews & Reports Part A
- **Backend Ownership:**
  - Database Objects: `dbo.sp_Property_Search` + `dbo.vw_Property_Complaint_Count` + 3 Rating Views
  - Controllers: `PropertiesController`, `LandlordPropertiesController`, `AdminPropertiesController`, `AmenitiesController`, `ViewingsController`, `LandlordViewingsController`, `AdminViewingsController`, `ReviewsController`, `ReportsController` (M1–M5, D1)
  - Services: `PropertyService` (unifies discovery, landlord CRUD & moderation, integrates **`sp_Property_Search`**), `AmenityService`, `ViewingService`, `ViewingLifecycleBackgroundService`, `ReviewService`, `ManagerialReportService` (M1–M5), `DetailedReportService` (D1)
  - **Key EF Core Tasks:** Integrate `sp_Property_Search`; `PropertyService` flagged-properties aggregation via `dbo.vw_Property_Complaint_Count` (with EF Core LINQ fallback) & Force-Delist transaction; 3-way Review upsert/delete/eligibility checks & UTC `Z` serialization; EF Core LINQ reports M1–M5 and Detailed Report D1.
- **Frontend Ownership:**
  - Shared UI: `src/components/common/DataTable.tsx`, `src/components/card/StatCard.tsx`
  - Pages: `src/pages/landing/*`, `src/pages/admin/{properties,amenities,viewings,reports}/*`, `src/pages/landlord/{properties,viewings,reviews}/*`, `src/pages/tenant/{viewings,reviews}/*` (`AdminManagerialReportsPage` M1–M5 & `AdminDetailedReportsPage` D1)
- **Submission Deliverables:** Cross-app GUI Usability & Operation-Oriented Audit (verifying zero raw IDs shown to users and consistent naming across all 54 pages + 12 modals) + API Swagger/Postman collection export.

#### Member 3 — Rental Applications, Leases, Co-Occupants, Tenant Billing & Reports Part B
- **Backend Ownership:**
  - Database Objects: `dbo.sp_Application_Approve` and `dbo.sp_Tenant_GetInvoices`
  - Controllers: `ApplicationsController`, `LandlordApplicationsController`, `LeasesController`, `AdminLeasesController`, `LandlordTenantsController`, `InvoicesController`, `PaymentsController`, `AdminInvoicesController`, `ReportsController` (M6–M10, D2)
  - Services: `ApplicationService` (integrates **`sp_Application_Approve`**), `LeaseService` (includes co-occupants management), `LandlordTenantDirectoryService`, `LeaseLifecycleBackgroundService` (hourly), `TenantInvoiceService` (integrates **`sp_Tenant_GetInvoices`**), `PaymentService`, `AdminInvoiceService`, `ManagerialReportService` (M6–M10), `DetailedReportService` (D2)
  - **Key EF Core Tasks:** Integrate `sp_Application_Approve` and `sp_Tenant_GetInvoices`; enforce `CK_Lease_Contract_Status` (`Active`, `Expired`, `Terminated`, `Renewed`) & `OriginalAmount = AmountToPay` / `AdjustmentTotal = 0m` initialization on all new invoices; co-occupant FullName/Age LINQ (editable by Tenant, Landlord & Admin); invoice payment & refund transactions; EF Core LINQ reports M6–M10 and Detailed Report D2.
- **Frontend Ownership:**
  - Pages: `src/pages/tenant/{applications,invoices}/*`, `src/pages/landlord/{applications,payments,tenants}/*`, `src/pages/shared/leases/*`, `src/pages/admin/invoices/*`, `src/pages/landlord/finances/LandlordReportsPage.tsx` (`D2`), `src/pages/admin/reports/AdminManagerialReportsPage.tsx` (`M6–M10`)
- **Submission Deliverables:** `ID.txt` (team & member roster), Workload Distribution Document (explicitly listing every file/endpoint/page owned by each member for individual grading), and Live Demo Script covering all 3 roles + business rules.

#### Member 4 — Maintenance, Move-Out Inspections, Service Marketplace, Expenses & Reports Part C
- **Backend Ownership:**
  - Database Objects: `dbo.sp_Maintenance_RecordCost`, `dbo.sp_Inspection_FinalizeDeposit`, and `dbo.sp_Landlord_GetFinancialSummary`
  - Controllers: `MaintenanceController`, `InspectionsController`, `ServiceCatalogController`, `ServiceOrdersController`, `LandlordExpensesController`, `ReportsController` (D3, D4)
  - Services: `MaintenanceService` (integrates **`sp_Maintenance_RecordCost`**), `InspectionService` (derived `IsFinalized`), `DepositSettlementService` (integrates **`sp_Inspection_FinalizeDeposit`**), `ServiceCatalogService`, `ServiceOrderService`, `LandlordExpenseService` (integrates **`sp_Landlord_GetFinancialSummary`** with SQL `2812` fallback), `DetailedReportService` (D3 & D4)
  - **Key EF Core Tasks:** Integrate `sp_Maintenance_RecordCost`, `sp_Inspection_FinalizeDeposit` (inserting settlement invoice on shortfall OR Landlord refund expense on deposit return), and `sp_Landlord_GetFinancialSummary` (`DECIMAL(18,2)`); `MaintenanceService` Tenant lease ownership validation & partial district search; `ServiceOrderService` order-total LINQ & completion-to-expense logic; `LandlordExpenseService` ownership validation & category `.GroupBy()` LINQ; Detailed Reports D3 & D4.
- **Frontend Ownership:**
  - Shared UI: `src/components/card/ChartCard.tsx`, `src/utils/csvExport.ts`
  - Pages: `src/pages/{tenant,landlord,admin}/maintenance/*`, `src/pages/{tenant,landlord}/inspections/*`, `src/pages/{admin,landlord,tenant}/services/*`, `src/pages/landlord/{expenses,finances}/*`, `src/pages/admin/reports/AdminDetailedReportsPage.tsx` (`D3`, `D4`), `src/pages/landlord/finances/LandlordReportsPage.tsx` (`D2`, `D3`)
- **Submission Deliverables:** End-to-end integration test pass (verifying Direct/Complaint Penalties, Bans, Tenant-only Invoices, Landlord-only Expenses, Maintenance-to-Expenses, all 7 SPs, 4 views, and all 14 reports) + Final Soft-Copy Submission Archive & `README.md`.

> **Shared-File Structure Note:** All backend services are registered centrally in `Extensions/ServiceCollectionExtensions.AddApplicationServices()`, and frontend routes are split by role in `frontend/src/routes/{publicRoutes,tenantRoutes,landlordRoutes,adminRoutes}.tsx`.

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
3. **Phase 3 Handshake:** `PenaltyService.CreatePenaltyAsync` updates `Invoices` directly for complaint-linked `DecreaseTenantInvoice` / `AddTenantInvoice` actions (preserving `Original_Amount`, `Adjustment_Total`, `Last_Adjusted_By`, `Last_Adjusted_At`, `Adjustment_Notes`) and inserts `Expenses` for Landlord `Addition` / `LandlordExpense` penalties, immediately reflected in Landlord Expenses and `sp_Landlord_GetFinancialSummary`.

---

## 6. `DB_Project.pdf` Implementation Phase Compliance & Final Deliverables Checklist

This checklist maps **100%** of the official `DB_Project.pdf` evaluation criteria (75% Implementation Phase + 5% Database Schema Report delivered with the final phase) to concrete, verifiable items inside our reduced EER scope.

| `DB_Project.pdf` Criterion | Weight | Requirement | Exact Coverage in Our App | Owner |
|---|---:|---|---|---|
| **User Support** | 5% | Multiple user types supported | 3 authenticated roles (`Tenant`, `Landlord`, `Admin`) + Public browsing | M1 |
| | | No hardcoded passwords; stored in DB; encrypted recommended | PBKDF2-HMAC-SHA512 hashed passwords via `PasswordHasher<User>` stored in `Users.Password` (plaintext fallback removed) | M1 |
| | | Individual username & password; Sign Up, Login, Logout, Change Password | Full Auth module (`RegisterPage`, `LoginPage`, Logout token revocation, `ChangePasswordPage`) | M1 |
| | | First Admin created manually & can change password; Admin creates other Admins through app | Seeded Admin changes password via `ChangePasswordPage`; `POST /api/users/admin` & `POST /api/admin/users/admin` + `CreateAdminModal` / `AdminCreateAdminPage` create additional **Admin** accounts (Tenants & Landlords self-register via Gmail OTP) | M1 |
| **System Functionality** | 50% | Comprehensive features for all user types; NO direct DB access after completion | 145 actions / 149 routes across 28 controllers + 54 React pages & 12 modals covering all 25 EER entities end-to-end | All |
| | | **At least 5 Stored Procedures used in the app (3 simple + 2 complex)** | **7 Stored Procedures + 4 Database Views + 3 Triggers** deployed via `Database/Sync_All_Stored_Procedures.sql` & EF Core migrations (`sp_Property_Search`, `sp_Tenant_GetInvoices`, `sp_Landlord_GetFinancialSummary`, `sp_Application_Approve`, `sp_Maintenance_RecordCost`, `sp_Inspection_FinalizeDeposit`, `sp_Refresh_Expired_Bans`) | M2, M3, M4 |
| **Reporting Facility** | 10% | **At least 8 Managerial statistical reports** (numeric stats: min, max, avg, count, sum) rendered in GUI | **10 Managerial Reports (M1–M10)** computed via EF Core LINQ (`ManagerialReportService`) and rendered live in `AdminManagerialReportsPage` with KPI cards, Recharts visuals & server-side CSV export | M2 (M1–M5), M3 (M6–M10) |
| | | **At least 3 Detailed statistical reports** (tabular with group-by, sorting, filtering) rendered in GUI | **4 Detailed Reports (D1–D4)** computed via EF Core LINQ (`DetailedReportService`) and rendered live in `DataTable` with group-by, sorting, filtering & server-side CSV export | M2 (D1), M3 (D2), M4 (D3–D4) |
| **GUI Quality** | 10% | Hide DB internals; **display Names instead of IDs** everywhere; **operation-oriented** interface | `useAdminUsersPicker` & user-scoped pickers, full display DTOs (`TenantName`, `LandlordName`, `PropertyAddress`, `PackageTitle`), task-based role sidebars (`navLinks.ts`) | M2 (Audit) + All |
| **Individual Role** | Graded Individually | Every member clearly identifies their exact implementation role | Per-member folder ownership, Git commit history & formal Workload Document | M3 (Doc) + All |
| **Final Delivery Package** | Mandatory | **(1) `ID.txt`** (team & member info) | Prepared & verified against official format | M3 |
| | | **(2) Workload Document** (items implemented by each member) | Exact mapping of Modules, Controllers, Services, SPs, EF Core logic, Reports & Pages per member | M3 |
| | | **(3) Database Schema Report (5%)** | Cover page (Cairo University SEM/CHS – team #) + corrected EER diagram + relational schema diagram (PKs, FKs, constraints) | M1 |
| | | **(4) Project Source Files + Sample Data (≥ 20 meaningful tuples in major tables)** | Clean Backend + Frontend repositories, `README.md` run instructions, verified database rebuild script | M4 |
| | | **(5) Live Demo Walkthrough** | End-to-end scripted demo showcasing all 3 roles, business rules (Direct Penalty, Ban, Invoice +/-, Landlord-only Expenses, Maintenance->Expenses), 5 SPs & 14 GUI Reports | M3 & All |

### Pre-Submission Verification Checklist
- [ ] All 4 team members can log in as Tenant, Landlord, and Admin using real PBKDF2 hashed passwords; pasting a raw DB hash string is rejected.
- [ ] Admin can create a new Admin directly from the UI (`CreateAdminModal` / `AdminCreateAdminPage`); Landlords & Tenants self-register via Gmail 6-digit OTP.
- [ ] Admin can issue a **Direct Penalty** (without a complaint, `Amount >= 0.01` per `CK_Penalty_Amount_ByType`) on both a Tenant (standalone `Penalty` row with `InvoiceId = null`) and a Landlord (records read-only Landlord Expense `Category = "Penalty"` on `Addition`) via EF Core transactions.
- [ ] Admin can **Ban** a Tenant or Landlord (temporary with UTC ISO `Ban_End_At` or permanent) **only if they have ≥ 1 prior non-ban `Penalty`**, atomically writing `Penalty(Type='Ban', Amount=0, Ban_Status='Active')` and updating `Users(Is_Banned=1, Is_Permanent_Ban, Ban_End_At)`.
- [ ] Login verifies credentials **first** (`401` on bad password), blocks permanent bans (`USER_BANNED_PERMANENT`) and active temporary bans (`USER_BANNED_TEMPORARY` showing `Ban_End_At`), and **auto-unbans expired temporary bans** both on-demand (login & `BanCheckMiddleware`) and via `BanExpiryBackgroundService`.
- [ ] Admin can apply complaint-linked Tenant invoice actions (`AddTenantInvoice` when penalizing a Tenant; `DecreaseTenantInvoice` when penalizing a Landlord) cleanly via EF Core transactions in `PenaltyService` with full `Penalty` audit history.
- [ ] Zero Landlord invoices and zero Tenant expenses exist anywhere in API or UI.
- [ ] Resolving a Maintenance Request (internally via Service Order or externally) automatically records the cost in Landlord `Expenses` via `sp_Maintenance_RecordCost`.
- [ ] All **7 Stored Procedures** (`sp_Property_Search`, `sp_Tenant_GetInvoices`, `sp_Landlord_GetFinancialSummary`, `sp_Application_Approve`, `sp_Maintenance_RecordCost`, `sp_Inspection_FinalizeDeposit`, `sp_Refresh_Expired_Bans`), **4 Views**, and **3 Triggers** are synced on `db86726` via `Database/Sync_All_Stored_Procedures.sql` and invoked live by the Backend.
- [ ] All **10 Managerial Reports** and **4 Detailed Reports** render cleanly in React with charts, group-by, sorting, and filtering.
- [ ] Zero raw numeric IDs appear in user-facing dropdowns, tables, or cards; every menu is operation-oriented.
- [ ] Final soft copy contains `ID.txt`, Workload Document, Schema Report (with official Cairo University Cover Page), and runnable Project Source Files.

---

## 7. Implementation Status & Final Submission Remaining Items

1. **Completed Code Deliverables (Batches 1–6):**
   - **Backend:** All 28 controllers (145 actions / 149 routes), 31 services/workers, DataAnnotations + custom attributes validation, `GlobalExceptionHandler`, `BanCheckMiddleware`, 7 Stored Procedures (`Database/Sync_All_Stored_Procedures.sql`), 4 database views (including `vw_Property_Complaint_Count`), 3 triggers, and all 14 GUI reports (M1–M10 + D1–D4) with server-side CSV export are **implemented and aligned to live `db86726`**.
   - **Frontend:** All 54 pages + 12 modals across Public, Tenant, Landlord, and Admin roles with TanStack Query, RHF + Zod schemas, CSS Modules + Light Theme design tokens, Recharts visuals, Skeleton loading system, and Vitest test suites are **implemented and verified**.
2. **External University Submission Deliverables (Not in Git Root):**
   - Prepare final `ID.txt`, formal Workload Distribution Document, Database Schema Report (with official Cairo University cover page & EER/relational diagrams), and Live Demo Script.

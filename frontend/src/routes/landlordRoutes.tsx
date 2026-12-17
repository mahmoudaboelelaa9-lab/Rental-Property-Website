import { lazy } from "react";
import type { RouteObject } from "react-router-dom";
import { ProtectedRoute } from "../auth/ProtectedRoute";
import { LandlordLayout } from "../layouts/LandlordLayout";
import { withLazyRoute } from "./LazyRoute";

const LandlordApplicationsPage = lazy(() =>
  import("../features/applications/pages/LandlordApplicationsPage").then((m) => ({
    default: m.LandlordApplicationsPage,
  }))
);
const LandlordPaymentsPage = lazy(() =>
  import("../features/billing/pages/LandlordPaymentsPage").then((m) => ({
    default: m.LandlordPaymentsPage,
  }))
);
const LandlordExpensesPage = lazy(() =>
  import("../features/expenses/pages/LandlordExpensesPage").then((m) => ({
    default: m.LandlordExpensesPage,
  }))
);
const LandlordFinancialSummaryPage = lazy(() =>
  import("../features/expenses/pages/LandlordFinancialSummaryPage").then((m) => ({
    default: m.LandlordFinancialSummaryPage,
  }))
);
const MyComplaintsAndPenaltiesPage = lazy(() =>
  import("../features/governance/pages/MyComplaintsAndPenaltiesPage").then((m) => ({
    default: m.MyComplaintsAndPenaltiesPage,
  }))
);
const LeaseDetailsPage = lazy(() =>
  import("../features/leases/pages/LeaseDetailsPage").then((m) => ({
    default: m.LeaseDetailsPage,
  }))
);
const LeasesListPage = lazy(() =>
  import("../features/leases/pages/LeasesListPage").then((m) => ({ default: m.LeasesListPage }))
);
const LandlordServiceMarketplacePage = lazy(() =>
  import("../features/marketplace/pages/LandlordServiceMarketplacePage").then((m) => ({
    default: m.LandlordServiceMarketplacePage,
  }))
);
const LandlordServiceOrdersPage = lazy(() =>
  import("../features/marketplace/pages/LandlordServiceOrdersPage").then((m) => ({
    default: m.LandlordServiceOrdersPage,
  }))
);
const LandlordPropertiesPage = lazy(() =>
  import("../features/properties/pages/LandlordPropertiesPage").then((m) => ({
    default: m.LandlordPropertiesPage,
  }))
);
const LandlordPropertyFormPage = lazy(() =>
  import("../features/properties/pages/LandlordPropertyFormPage").then((m) => ({
    default: m.LandlordPropertyFormPage,
  }))
);
const LandlordViewingsPage = lazy(() =>
  import("../features/viewings/pages/LandlordViewingsPage").then((m) => ({
    default: m.LandlordViewingsPage,
  }))
);
const LandlordReportsPage = lazy(() =>
  import("../pages/landlord/finances/LandlordReportsPage").then((m) => ({
    default: m.LandlordReportsPage,
  }))
);
const LandlordInspectionCreatePage = lazy(() =>
  import("../pages/landlord/inspections/LandlordInspectionCreatePage").then((m) => ({
    default: m.LandlordInspectionCreatePage,
  }))
);
const LandlordInspectionDetailPage = lazy(() =>
  import("../pages/landlord/inspections/LandlordInspectionDetailPage").then((m) => ({
    default: m.LandlordInspectionDetailPage,
  }))
);
const LandlordInspectionsListPage = lazy(() =>
  import("../pages/landlord/inspections/LandlordInspectionsListPage").then((m) => ({
    default: m.LandlordInspectionsListPage,
  }))
);
const LandlordMaintenanceDetailPage = lazy(() =>
  import("../pages/landlord/maintenance/LandlordMaintenanceDetailPage").then((m) => ({
    default: m.LandlordMaintenanceDetailPage,
  }))
);
const LandlordMaintenanceListPage = lazy(() =>
  import("../pages/landlord/maintenance/LandlordMaintenanceListPage").then((m) => ({
    default: m.LandlordMaintenanceListPage,
  }))
);
const LandlordReviewsPage = lazy(() =>
  import("../pages/landlord/reviews/LandlordReviewsPage").then((m) => ({
    default: m.LandlordReviewsPage,
  }))
);
const LandlordTenantHistoryPage = lazy(() =>
  import("../pages/landlord/tenants/LandlordTenantHistoryPage").then((m) => ({
    default: m.LandlordTenantHistoryPage,
  }))
);
const LandlordTenantsDirectoryPage = lazy(() =>
  import("../pages/landlord/tenants/LandlordTenantsDirectoryPage").then((m) => ({
    default: m.LandlordTenantsDirectoryPage,
  }))
);

export const landlordRoutes: RouteObject[] = [
  {
    element: <ProtectedRoute allowedRoles={["Landlord"]} />,
    children: [
      {
        element: <LandlordLayout />,
        children: [
          {
            path: "/landlord/properties",
            element: withLazyRoute(<LandlordPropertiesPage />, "table"),
          },
          {
            path: "/landlord/properties/new",
            element: withLazyRoute(<LandlordPropertyFormPage />, "form"),
          },
          {
            path: "/landlord/properties/:id/edit",
            element: withLazyRoute(<LandlordPropertyFormPage />, "form"),
          },
          {
            path: "/landlord/viewings",
            element: withLazyRoute(<LandlordViewingsPage />, "table"),
          },
          {
            path: "/landlord/applications",
            element: withLazyRoute(<LandlordApplicationsPage />, "table"),
          },
          { path: "/landlord/leases", element: withLazyRoute(<LeasesListPage />, "table") },
          {
            path: "/landlord/leases/:leaseId",
            element: withLazyRoute(<LeaseDetailsPage />, "detail"),
          },
          {
            path: "/landlord/tenants",
            element: withLazyRoute(<LandlordTenantsDirectoryPage />, "table"),
          },
          {
            path: "/landlord/tenants/:tenantId",
            element: withLazyRoute(<LandlordTenantHistoryPage />, "detail"),
          },
          { path: "/landlord/reviews", element: withLazyRoute(<LandlordReviewsPage />, "cards") },
          {
            path: "/landlord/payments",
            element: withLazyRoute(<LandlordPaymentsPage view="payments" />, "table"),
          },
          {
            path: "/landlord/overdue",
            element: withLazyRoute(<LandlordPaymentsPage view="overdue" />, "table"),
          },
          {
            path: "/landlord/expenses",
            element: withLazyRoute(<LandlordExpensesPage />, "table"),
          },
          {
            path: "/landlord/finance",
            element: withLazyRoute(<LandlordFinancialSummaryPage />, "chart"),
          },
          { path: "/landlord/reports", element: withLazyRoute(<LandlordReportsPage />, "chart") },
          {
            path: "/landlord/marketplace",
            element: withLazyRoute(<LandlordServiceMarketplacePage />, "cards"),
          },
          {
            path: "/landlord/orders",
            element: withLazyRoute(<LandlordServiceOrdersPage />, "table"),
          },
          {
            path: "/landlord/maintenance",
            element: withLazyRoute(<LandlordMaintenanceListPage />, "table"),
          },
          {
            path: "/landlord/maintenance/:reqId",
            element: withLazyRoute(<LandlordMaintenanceDetailPage />, "detail"),
          },
          {
            path: "/landlord/inspections",
            element: withLazyRoute(<LandlordInspectionsListPage />, "table"),
          },
          {
            path: "/landlord/inspections/new",
            element: withLazyRoute(<LandlordInspectionCreatePage />, "form"),
          },
          {
            path: "/landlord/inspections/:reportId",
            element: withLazyRoute(<LandlordInspectionDetailPage />, "detail"),
          },
          {
            path: "/landlord/complaints",
            element: withLazyRoute(
              <MyComplaintsAndPenaltiesPage role="Landlord" view="complaints" />,
              "table"
            ),
          },
          {
            path: "/landlord/penalties",
            element: withLazyRoute(
              <MyComplaintsAndPenaltiesPage role="Landlord" view="penalties" />,
              "table"
            ),
          },
        ],
      },
    ],
  },
];

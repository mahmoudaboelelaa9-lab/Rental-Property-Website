import { lazy } from "react";
import type { RouteObject } from "react-router-dom";
import { ProtectedRoute } from "./ProtectedRoute";
import { TenantLayout } from "../layouts/TenantLayout";
import { withLazyRoute } from "./LazyRoute";

const TenantApplicationsPage = lazy(() =>
  import("../pages/tenant/applications/TenantApplicationsPage").then((m) => ({
    default: m.TenantApplicationsPage,
  }))
);
const MyInvoicesPage = lazy(() =>
  import("../pages/tenant/invoices/MyInvoicesPage").then((m) => ({ default: m.MyInvoicesPage }))
);
const MyComplaintsAndPenaltiesPage = lazy(() =>
  import("../pages/shared/complaints/MyComplaintsAndPenaltiesPage").then((m) => ({
    default: m.MyComplaintsAndPenaltiesPage,
  }))
);
const LeaseDetailsPage = lazy(() =>
  import("../pages/shared/leases/LeaseDetailsPage").then((m) => ({
    default: m.LeaseDetailsPage,
  }))
);
const LeasesListPage = lazy(() =>
  import("../pages/shared/leases/LeasesListPage").then((m) => ({ default: m.LeasesListPage }))
);
const TenantBrowseServicesPage = lazy(() =>
  import("../pages/tenant/services/TenantBrowseServicesPage").then((m) => ({
    default: m.TenantBrowseServicesPage,
  }))
);
const TenantViewingsPage = lazy(() =>
  import("../pages/tenant/viewings/TenantViewingsPage").then((m) => ({
    default: m.TenantViewingsPage,
  }))
);
const TenantInspectionDetailPage = lazy(() =>
  import("../pages/tenant/inspections/TenantInspectionDetailPage").then((m) => ({
    default: m.TenantInspectionDetailPage,
  }))
);
const TenantInspectionsListPage = lazy(() =>
  import("../pages/tenant/inspections/TenantInspectionsListPage").then((m) => ({
    default: m.TenantInspectionsListPage,
  }))
);
const TenantMaintenanceCreatePage = lazy(() =>
  import("../pages/tenant/maintenance/TenantMaintenanceCreatePage").then((m) => ({
    default: m.TenantMaintenanceCreatePage,
  }))
);
const TenantMaintenanceDetailPage = lazy(() =>
  import("../pages/tenant/maintenance/TenantMaintenanceDetailPage").then((m) => ({
    default: m.TenantMaintenanceDetailPage,
  }))
);
const TenantMaintenanceListPage = lazy(() =>
  import("../pages/tenant/maintenance/TenantMaintenanceListPage").then((m) => ({
    default: m.TenantMaintenanceListPage,
  }))
);
const TenantReviewsPage = lazy(() =>
  import("../pages/tenant/reviews/TenantReviewsPage").then((m) => ({
    default: m.TenantReviewsPage,
  }))
);

export const tenantRoutes: RouteObject[] = [
  {
    element: <ProtectedRoute allowedRoles={["Tenant"]} />,
    children: [
      {
        element: <TenantLayout />,
        children: [
          { path: "/viewings", element: withLazyRoute(<TenantViewingsPage />, "table") },
          { path: "/applications", element: withLazyRoute(<TenantApplicationsPage />, "table") },
          { path: "/leases", element: withLazyRoute(<LeasesListPage />, "table") },
          { path: "/leases/:leaseId", element: withLazyRoute(<LeaseDetailsPage />, "detail") },
          { path: "/tenant/invoices", element: withLazyRoute(<MyInvoicesPage />, "table") },
          {
            path: "/tenant/maintenance",
            element: withLazyRoute(<TenantMaintenanceListPage />, "table"),
          },
          {
            path: "/tenant/maintenance/new",
            element: withLazyRoute(<TenantMaintenanceCreatePage />, "form"),
          },
          {
            path: "/tenant/maintenance/:reqId",
            element: withLazyRoute(<TenantMaintenanceDetailPage />, "detail"),
          },
          {
            path: "/tenant/inspections",
            element: withLazyRoute(<TenantInspectionsListPage />, "table"),
          },
          {
            path: "/tenant/inspections/lease/:leaseId",
            element: withLazyRoute(<TenantInspectionDetailPage lookupBy="lease" />, "detail"),
          },
          {
            path: "/tenant/inspections/:reportId",
            element: withLazyRoute(<TenantInspectionDetailPage />, "detail"),
          },
          {
            path: "/tenant/services",
            element: withLazyRoute(<TenantBrowseServicesPage />, "cards"),
          },
          { path: "/tenant/reviews", element: withLazyRoute(<TenantReviewsPage />, "cards") },
          {
            path: "/tenant/complaints",
            element: withLazyRoute(
              <MyComplaintsAndPenaltiesPage role="Tenant" view="complaints" />,
              "table"
            ),
          },
          {
            path: "/tenant/penalties",
            element: withLazyRoute(
              <MyComplaintsAndPenaltiesPage role="Tenant" view="penalties" />,
              "table"
            ),
          },
        ],
      },
    ],
  },
];

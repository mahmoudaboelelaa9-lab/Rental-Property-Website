import { lazy } from "react";
import type { RouteObject } from "react-router-dom";
import { ProtectedRoute } from "./ProtectedRoute";
import { AdminLayout } from "../layouts/AdminLayout";
import { withLazyRoute } from "./LazyRoute";

const AdminInvoicesAuditPage = lazy(() =>
  import("../pages/admin/invoices/AdminInvoicesAuditPage").then((m) => ({
    default: m.AdminInvoicesAuditPage,
  }))
);
const AdminBansPage = lazy(() =>
  import("../pages/admin/bans/AdminBansPage").then((m) => ({ default: m.AdminBansPage }))
);
const AdminComplaintsQueuePage = lazy(() =>
  import("../pages/admin/complaints/AdminComplaintsQueuePage").then((m) => ({
    default: m.AdminComplaintsQueuePage,
  }))
);
const AdminPenaltiesPage = lazy(() =>
  import("../pages/admin/penalties/AdminPenaltiesPage").then((m) => ({
    default: m.AdminPenaltiesPage,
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
const AdminServiceCatalogPage = lazy(() =>
  import("../pages/admin/services/AdminServiceCatalogPage").then((m) => ({
    default: m.AdminServiceCatalogPage,
  }))
);
const AdminPropertiesPage = lazy(() =>
  import("../pages/admin/properties/AdminPropertiesPage").then((m) => ({
    default: m.AdminPropertiesPage,
  }))
);
const AdminCreateAdminPage = lazy(() =>
  import("../pages/admin/users/AdminCreateAdminPage").then((m) => ({
    default: m.AdminCreateAdminPage,
  }))
);
const AdminUsersPage = lazy(() =>
  import("../pages/admin/users/AdminUsersPage").then((m) => ({ default: m.AdminUsersPage }))
);
const AdminViewingsPage = lazy(() =>
  import("../pages/admin/viewings/AdminViewingsPage").then((m) => ({
    default: m.AdminViewingsPage,
  }))
);
const AdminAmenitiesPage = lazy(() =>
  import("../pages/admin/amenities/AdminAmenitiesPage").then((m) => ({
    default: m.AdminAmenitiesPage,
  }))
);
const AdminMaintenanceListPage = lazy(() =>
  import("../pages/admin/maintenance/AdminMaintenanceListPage").then((m) => ({
    default: m.AdminMaintenanceListPage,
  }))
);
const FlaggedPropertiesPage = lazy(() =>
  import("../pages/admin/properties/FlaggedPropertiesPage").then((m) => ({
    default: m.FlaggedPropertiesPage,
  }))
);
const AdminDetailedReportsPage = lazy(() =>
  import("../pages/admin/reports/AdminDetailedReportsPage").then((m) => ({
    default: m.AdminDetailedReportsPage,
  }))
);
const AdminManagerialReportsPage = lazy(() =>
  import("../pages/admin/reports/AdminManagerialReportsPage").then((m) => ({
    default: m.AdminManagerialReportsPage,
  }))
);

export const adminRoutes: RouteObject[] = [
  {
    element: <ProtectedRoute allowedRoles={["Admin"]} />,
    children: [
      {
        element: <AdminLayout />,
        children: [
          {
            path: "/admin/reports/managerial",
            element: withLazyRoute(<AdminManagerialReportsPage />, "chart"),
          },
          {
            path: "/admin/reports/detailed",
            element: withLazyRoute(<AdminDetailedReportsPage />, "chart"),
          },
          { path: "/admin/properties", element: withLazyRoute(<AdminPropertiesPage />, "table") },
          {
            path: "/admin/properties/flagged",
            element: withLazyRoute(<FlaggedPropertiesPage />, "table"),
          },
          { path: "/admin/amenities", element: withLazyRoute(<AdminAmenitiesPage />, "table") },
          { path: "/admin/catalog", element: withLazyRoute(<AdminServiceCatalogPage />, "table") },
          { path: "/admin/viewings", element: withLazyRoute(<AdminViewingsPage />, "table") },
          { path: "/admin/leases", element: withLazyRoute(<LeasesListPage />, "table") },
          {
            path: "/admin/leases/:leaseId",
            element: withLazyRoute(<LeaseDetailsPage />, "detail"),
          },
          {
            path: "/admin/maintenance",
            element: withLazyRoute(<AdminMaintenanceListPage />, "table"),
          },
          { path: "/admin/invoices", element: withLazyRoute(<AdminInvoicesAuditPage />, "table") },
          {
            path: "/admin/complaints",
            element: withLazyRoute(<AdminComplaintsQueuePage />, "table"),
          },
          { path: "/admin/penalties", element: withLazyRoute(<AdminPenaltiesPage />, "table") },
          { path: "/admin/bans", element: withLazyRoute(<AdminBansPage />, "table") },
          { path: "/admin/users", element: withLazyRoute(<AdminUsersPage />, "table") },
          { path: "/admin/users/new", element: withLazyRoute(<AdminCreateAdminPage />, "form") },
        ],
      },
    ],
  },
];

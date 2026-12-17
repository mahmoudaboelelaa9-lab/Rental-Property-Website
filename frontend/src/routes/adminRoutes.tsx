import type { RouteObject } from "react-router-dom";
import { ProtectedRoute } from "../auth/ProtectedRoute";
import { AdminInvoicesAuditPage } from "../features/billing/pages/AdminInvoicesAuditPage";
import { AdminBansPage } from "../features/governance/pages/AdminBansPage";
import { AdminComplaintsQueuePage } from "../features/governance/pages/AdminComplaintsQueuePage";
import { AdminPenaltiesPage } from "../features/governance/pages/AdminPenaltiesPage";
import { LeaseDetailsPage } from "../features/leases/pages/LeaseDetailsPage";
import { LeasesListPage } from "../features/leases/pages/LeasesListPage";
import { AdminServiceCatalogPage } from "../features/marketplace/pages/AdminServiceCatalogPage";
import { AdminPropertiesPage } from "../features/properties/pages/AdminPropertiesPage";
import { AdminCreateAdminPage } from "../features/users/pages/AdminCreateAdminPage";
import { AdminUsersPage } from "../features/users/pages/AdminUsersPage";
import { AdminViewingsPage } from "../features/viewings/pages/AdminViewingsPage";
import { AdminLayout } from "../layouts/AdminLayout";
import { AdminAmenitiesPage } from "../pages/admin/amenities/AdminAmenitiesPage";
import { AdminMaintenanceListPage } from "../pages/admin/maintenance/AdminMaintenanceListPage";
import { FlaggedPropertiesPage } from "../pages/admin/properties/FlaggedPropertiesPage";
import { AdminDetailedReportsPage } from "../pages/admin/reports/AdminDetailedReportsPage";
import { AdminManagerialReportsPage } from "../pages/admin/reports/AdminManagerialReportsPage";

export const adminRoutes: RouteObject[] = [
  {
    element: <ProtectedRoute allowedRoles={["Admin"]} />,
    children: [
      {
        element: <AdminLayout />,
        children: [
          { path: "/admin/reports/managerial", element: <AdminManagerialReportsPage /> },
          { path: "/admin/reports/detailed", element: <AdminDetailedReportsPage /> },
          { path: "/admin/properties", element: <AdminPropertiesPage /> },
          { path: "/admin/properties/flagged", element: <FlaggedPropertiesPage /> },
          { path: "/admin/amenities", element: <AdminAmenitiesPage /> },
          { path: "/admin/catalog", element: <AdminServiceCatalogPage /> },
          { path: "/admin/viewings", element: <AdminViewingsPage /> },
          { path: "/admin/leases", element: <LeasesListPage /> },
          { path: "/admin/leases/:leaseId", element: <LeaseDetailsPage /> },
          { path: "/admin/maintenance", element: <AdminMaintenanceListPage /> },
          { path: "/admin/invoices", element: <AdminInvoicesAuditPage /> },
          { path: "/admin/complaints", element: <AdminComplaintsQueuePage /> },
          { path: "/admin/penalties", element: <AdminPenaltiesPage /> },
          { path: "/admin/bans", element: <AdminBansPage /> },
          { path: "/admin/users", element: <AdminUsersPage /> },
          { path: "/admin/users/new", element: <AdminCreateAdminPage /> },
        ],
      },
    ],
  },
];

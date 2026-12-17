import type { RouteObject } from "react-router-dom";
import { ProtectedRoute } from "../auth/ProtectedRoute";
import { LandlordApplicationsPage } from "../features/applications/pages/LandlordApplicationsPage";
import { LandlordPaymentsPage } from "../features/billing/pages/LandlordPaymentsPage";
import { MyComplaintsAndPenaltiesPage } from "../features/governance/pages/MyComplaintsAndPenaltiesPage";
import { LeaseDetailsPage } from "../features/leases/pages/LeaseDetailsPage";
import { LeasesListPage } from "../features/leases/pages/LeasesListPage";
import { LandlordPropertiesPage } from "../features/properties/pages/LandlordPropertiesPage";
import { LandlordPropertyFormPage } from "../features/properties/pages/LandlordPropertyFormPage";
import { LandlordViewingsPage } from "../features/viewings/pages/LandlordViewingsPage";
import { LandlordLayout } from "../layouts/LandlordLayout";

export const landlordRoutes: RouteObject[] = [
  {
    element: <ProtectedRoute allowedRoles={["Landlord"]} />,
    children: [
      {
        element: <LandlordLayout />,
        children: [
          { path: "/landlord/properties", element: <LandlordPropertiesPage /> },
          { path: "/landlord/properties/new", element: <LandlordPropertyFormPage /> },
          { path: "/landlord/properties/:id/edit", element: <LandlordPropertyFormPage /> },
          { path: "/landlord/viewings", element: <LandlordViewingsPage /> },
          { path: "/landlord/applications", element: <LandlordApplicationsPage /> },
          { path: "/landlord/leases", element: <LeasesListPage /> },
          { path: "/landlord/leases/:leaseId", element: <LeaseDetailsPage /> },
          { path: "/landlord/payments", element: <LandlordPaymentsPage view="payments" /> },
          { path: "/landlord/overdue", element: <LandlordPaymentsPage view="overdue" /> },
          {
            path: "/landlord/complaints",
            element: <MyComplaintsAndPenaltiesPage role="Landlord" view="complaints" />,
          },
          {
            path: "/landlord/penalties",
            element: <MyComplaintsAndPenaltiesPage role="Landlord" view="penalties" />,
          },
        ],
      },
    ],
  },
];

import { Navigate, type RouteObject } from "react-router-dom";
import { ProtectedRoute } from "../auth/ProtectedRoute";
import { BannedAccountPage } from "../features/auth/pages/BannedAccountPage";
import { LoginPage } from "../features/auth/pages/LoginPage";
import { RegisterPage } from "../features/auth/pages/RegisterPage";
import { PropertiesListPage } from "../features/properties/pages/PropertiesListPage";
import { PropertyDetailsPage } from "../features/properties/pages/PropertyDetailsPage";
import { ChangePasswordPage } from "../features/users/pages/ChangePasswordPage";
import { ProfilePage } from "../features/users/pages/ProfilePage";
import { PublicLayout } from "../layouts/PublicLayout";

export const publicRoutes: RouteObject[] = [
  {
    element: <PublicLayout />,
    children: [
      { path: "/", element: <Navigate to="/properties" replace /> },
      { path: "/login", element: <LoginPage /> },
      { path: "/register", element: <RegisterPage /> },
      { path: "/banned", element: <BannedAccountPage /> },
      { path: "/properties", element: <PropertiesListPage /> },
      { path: "/properties/:id", element: <PropertyDetailsPage /> },
      { path: "/users/:id", element: <ProfilePage /> },
      {
        element: <ProtectedRoute />,
        children: [
          { path: "/profile", element: <ProfilePage /> },
          { path: "/profile/change-password", element: <ChangePasswordPage /> },
        ],
      },
    ],
  },
];

import { lazy } from "react";
import { Navigate, type RouteObject } from "react-router-dom";
import { ProtectedRoute } from "../auth/ProtectedRoute";
import { PublicLayout } from "../layouts/PublicLayout";
import { withLazyRoute } from "./LazyRoute";

const BannedAccountPage = lazy(() =>
  import("../features/auth/pages/BannedAccountPage").then((m) => ({
    default: m.BannedAccountPage,
  }))
);
const LoginPage = lazy(() =>
  import("../features/auth/pages/LoginPage").then((m) => ({ default: m.LoginPage }))
);
const RegisterPage = lazy(() =>
  import("../features/auth/pages/RegisterPage").then((m) => ({ default: m.RegisterPage }))
);
const PropertyDetailsPage = lazy(() =>
  import("../features/properties/pages/PropertyDetailsPage").then((m) => ({
    default: m.PropertyDetailsPage,
  }))
);
const BrowsePropertiesPage = lazy(() =>
  import("../pages/landing/BrowsePropertiesPage").then((m) => ({
    default: m.BrowsePropertiesPage,
  }))
);
const ChangePasswordPage = lazy(() =>
  import("../features/users/pages/ChangePasswordPage").then((m) => ({
    default: m.ChangePasswordPage,
  }))
);
const ProfilePage = lazy(() =>
  import("../features/users/pages/ProfilePage").then((m) => ({ default: m.ProfilePage }))
);

export const publicRoutes: RouteObject[] = [
  {
    element: <PublicLayout />,
    children: [
      { path: "/", element: <Navigate to="/properties" replace /> },
      { path: "/login", element: withLazyRoute(<LoginPage />, "form") },
      { path: "/register", element: withLazyRoute(<RegisterPage />, "form") },
      { path: "/banned", element: withLazyRoute(<BannedAccountPage />, "form") },
      { path: "/properties", element: withLazyRoute(<BrowsePropertiesPage />, "cards") },
      { path: "/properties/:id", element: withLazyRoute(<PropertyDetailsPage />, "detail") },
      { path: "/users/:id", element: withLazyRoute(<ProfilePage />, "detail") },
      {
        element: <ProtectedRoute />,
        children: [
          { path: "/profile", element: withLazyRoute(<ProfilePage />, "form") },
          {
            path: "/profile/change-password",
            element: withLazyRoute(<ChangePasswordPage />, "form"),
          },
        ],
      },
    ],
  },
];

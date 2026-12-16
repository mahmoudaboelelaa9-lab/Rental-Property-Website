import React from "react";
import { Outlet } from "react-router-dom";
import { useAuth } from "../auth/AuthContext";
import { AppNavbar, type NavItem } from "./AppNavbar";
import { ADMIN_NAV_LINKS } from "./AdminLayout";
import { LANDLORD_NAV_LINKS } from "./LandlordLayout";
import { TENANT_NAV_LINKS } from "./TenantLayout";

const GUEST_NAV_LINKS: NavItem[] = [
  { to: "/properties", label: "Explore Properties" },
];

export const PublicLayout: React.FC = () => {
  const { user, isAuthenticated } = useAuth();

  const links = !isAuthenticated || !user
    ? GUEST_NAV_LINKS
    : user.role === "Admin"
    ? ADMIN_NAV_LINKS
    : user.role === "Landlord"
    ? LANDLORD_NAV_LINKS
    : TENANT_NAV_LINKS;

  return (
    <>
      <AppNavbar links={links} />
      <main>
        <Outlet />
      </main>
    </>
  );
};

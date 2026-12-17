import React from "react";
import { Outlet } from "react-router-dom";
import { AppNavbar, type NavItem } from "./AppNavbar";

export const TENANT_NAV_LINKS: NavItem[] = [
  { to: "/properties", label: "Explore Properties" },
  { to: "/applications", label: "My Applications" },
  { to: "/viewings", label: "My Viewings" },
  { to: "/leases", label: "My Leases" },
  { to: "/tenant/invoices", label: "Pay Rent & Invoices" },
];

export const TenantLayout: React.FC = () => (
  <>
    <AppNavbar links={TENANT_NAV_LINKS} />
    <main>
      <Outlet />
    </main>
  </>
);

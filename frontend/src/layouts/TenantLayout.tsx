import React from "react";
import type { NavItem } from "./AppNavbar";
import { AppShell } from "./AppShell";

export const TENANT_NAV_LINKS: NavItem[] = [
  { to: "/properties", label: "Explore Properties", icon: "home", section: "Rentals" },
  { to: "/applications", label: "My Applications", icon: "file-text", section: "Rentals" },
  { to: "/viewings", label: "My Viewings", icon: "calendar", section: "Rentals" },
  { to: "/leases", label: "My Leases", icon: "clipboard", section: "Rentals" },
  { to: "/tenant/reviews", label: "My Reviews", icon: "star", section: "Rentals" },
  { to: "/tenant/invoices", label: "Pay Rent & Invoices", icon: "credit-card", section: "Billing" },
  { to: "/tenant/maintenance", label: "Report & Track Maintenance", icon: "wrench", section: "Services" },
  { to: "/tenant/inspections", label: "Move-Out Settlements", icon: "shield-check", section: "Services" },
  { to: "/tenant/services", label: "Browse Services", icon: "package", section: "Services" },
  { to: "/tenant/complaints", label: "My Complaints", icon: "message-square", section: "Governance" },
  { to: "/tenant/penalties", label: "My Penalties", icon: "gavel", section: "Governance" },
];

export const TenantLayout: React.FC = () => (
  <AppShell roleLabel="Tenant Portal" roleVariant="tenant" links={TENANT_NAV_LINKS} />
);

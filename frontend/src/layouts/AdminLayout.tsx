import React from "react";
import type { NavItem } from "./AppNavbar";
import { AppShell } from "./AppShell";

export const ADMIN_NAV_LINKS: NavItem[] = [
  { to: "/admin/reports/managerial", label: "Executive Dashboard", icon: "bar-chart", section: "Analytics" },
  { to: "/admin/reports/detailed", label: "Detailed Reports", icon: "file-text", section: "Analytics" },
  { to: "/admin/properties", label: "Properties", end: true, icon: "building", section: "Operations" },
  { to: "/admin/properties/flagged", label: "Flagged Properties", icon: "flag", section: "Operations" },
  { to: "/admin/amenities", label: "Amenities", icon: "sparkles", section: "Operations" },
  { to: "/admin/catalog", label: "Service Catalog", icon: "package", section: "Operations" },
  { to: "/admin/viewings", label: "Viewings", icon: "calendar", section: "Operations" },
  { to: "/admin/leases", label: "Leases", icon: "clipboard", section: "Operations" },
  { to: "/admin/maintenance", label: "Maintenance Oversight", icon: "wrench", section: "Operations" },
  { to: "/admin/invoices", label: "Invoices & Payments", icon: "credit-card", section: "Billing" },
  { to: "/admin/complaints", label: "Complaints Queue", icon: "message-square", section: "Governance" },
  { to: "/admin/penalties", label: "Penalties", icon: "gavel", section: "Governance" },
  { to: "/admin/bans", label: "User Bans", icon: "ban", section: "Governance" },
  { to: "/admin/users", label: "Users Directory", icon: "users", section: "Administration" },
];

export const AdminLayout: React.FC = () => (
  <AppShell roleLabel="Admin Console" roleVariant="admin" links={ADMIN_NAV_LINKS} />
);

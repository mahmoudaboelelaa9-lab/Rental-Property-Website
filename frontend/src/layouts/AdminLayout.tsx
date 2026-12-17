import React from "react";
import { AppShell } from "./AppShell";
import { ADMIN_NAV_LINKS } from "./navLinks";

export const AdminLayout: React.FC = () => (
  <AppShell roleLabel="Admin Console" roleVariant="admin" links={ADMIN_NAV_LINKS} />
);

import React from "react";
import { AppShell } from "./AppShell";
import { TENANT_NAV_LINKS } from "./navLinks";

export const TenantLayout: React.FC = () => (
  <AppShell roleLabel="Tenant Portal" roleVariant="tenant" links={TENANT_NAV_LINKS} />
);

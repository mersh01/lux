"use client";

import { AppShell, Guard } from "@/components/layout/AppShell";

export default function AdminLayout({ children }: { children: React.ReactNode }) {
  return (
    <Guard allow={["admin", "operator"]}>
      <AppShell>{children}</AppShell>
    </Guard>
  );
}

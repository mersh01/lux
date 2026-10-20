"use client";

import { AppShell, Guard } from "@/components/layout/AppShell";

export default function CustomerLayout({ children }: { children: React.ReactNode }) {
  return (
    <Guard allow={["customer"]} allowGuestBrowse>
      <AppShell>{children}</AppShell>
    </Guard>
  );
}

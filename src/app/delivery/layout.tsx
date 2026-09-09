"use client";

import { AppShell, Guard } from "@/components/layout/AppShell";

export default function DeliveryLayout({ children }: { children: React.ReactNode }) {
  return (
    <Guard allow={["delivery"]}>
      <AppShell>{children}</AppShell>
    </Guard>
  );
}

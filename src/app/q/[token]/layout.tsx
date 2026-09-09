"use client";

import { AppShell, Guard } from "@/components/layout/AppShell";

export default function QrLayout({ children }: { children: React.ReactNode }) {
  return (
    <AppShell hideNav>
      {children}
    </AppShell>
  );
}

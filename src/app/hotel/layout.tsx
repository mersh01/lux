"use client";

import { AppShell, Guard } from "@/components/layout/AppShell";

export default function HotelLayout({ children }: { children: React.ReactNode }) {
  return (
    <Guard allow={["hotel_owner", "hotel_staff"]}>
      <AppShell>{children}</AppShell>
    </Guard>
  );
}

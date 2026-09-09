"use client";

import { EmptyState } from "@/components/ui/Primitives";
import { hasPerm, type HotelModule, type PermAction } from "@/lib/permissions";
import { useApp } from "@/lib/store";
import type { ReactNode } from "react";

export function AccessGate({
  module,
  action = "read",
  children,
}: {
  module: HotelModule;
  action?: PermAction;
  children: ReactNode;
}) {
  const { user, t } = useApp();
  if (!user || !hasPerm(user, module, action)) {
    return <EmptyState title={t("perm.denied")} body={t("perm.deniedBody")} />;
  }
  return <>{children}</>;
}

"use client";

import { useRouter } from "next/navigation";
import { ALL_ROLES, homePath, type Role } from "@/lib/types";
import { useApp } from "@/lib/store";
import type { MsgKey } from "@/lib/i18n";

export function RoleSwitcher({ compact = false }: { compact?: boolean }) {
  const { user, switchRole, t } = useApp();
  const router = useRouter();
  if (!user?.canSwitch) return null;

  return (
    <label className="flex items-center gap-1 text-xs">
      {compact ? null : <span className="hidden sm:inline opacity-80">{t("role.switch")}</span>}
      <select
        value={user.role}
        aria-label={t("role.switch")}
        onChange={async (event) => {
          const next = await switchRole(event.target.value as Role);
          router.push(homePath(next.role));
        }}
        className="h-8 max-w-[9.5rem] rounded-md border border-current/30 bg-transparent px-2 text-xs font-semibold outline-none"
      >
        {ALL_ROLES.map((role) => (
          <option key={role} value={role}>
            {t(`role.${role}` as MsgKey)}
          </option>
        ))}
      </select>
    </label>
  );
}

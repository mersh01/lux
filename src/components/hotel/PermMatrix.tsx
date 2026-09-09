"use client";

import {
  HOTEL_MODULES,
  PERM_ACTIONS,
  togglePerm,
  type HotelModule,
  type PermAction,
  type StaffPerms,
} from "@/lib/permissions";
import { useApp } from "@/lib/store";
import type { MsgKey } from "@/lib/i18n";

const MODULE_KEYS: Record<HotelModule, MsgKey> = {
  dashboard: "perm.dashboard",
  orders: "perm.orders",
  kitchen: "perm.kitchen",
  menu: "perm.menu",
  rooms: "perm.rooms",
  tables: "perm.tables",
  staff: "perm.staff",
};

const ACTION_KEYS: Record<PermAction, MsgKey> = {
  read: "perm.view",
  create: "perm.create",
  update: "perm.update",
  delete: "perm.delete",
};

export function PermMatrix({
  value,
  onChange,
}: {
  value: StaffPerms;
  onChange: (next: StaffPerms) => void;
}) {
  const { t } = useApp();
  return (
    <div className="overflow-x-auto">
      <table className="w-full min-w-[420px] text-left text-sm">
        <thead>
          <tr className="border-b border-line text-xs uppercase tracking-wide text-muted">
            <th className="py-2 pr-3 font-semibold">{t("perm.access")}</th>
            {PERM_ACTIONS.map((action) => (
              <th key={action} className="px-2 py-2 text-center font-semibold">
                {t(ACTION_KEYS[action])}
              </th>
            ))}
          </tr>
        </thead>
        <tbody>
          {HOTEL_MODULES.map((module) => (
            <tr key={module} className="border-b border-line/70">
              <td className="py-2 pr-3 font-medium">{t(MODULE_KEYS[module])}</td>
              {PERM_ACTIONS.map((action) => (
                <td key={action} className="px-2 py-2 text-center">
                  <input
                    type="checkbox"
                    checked={value[module].includes(action)}
                    onChange={() => onChange(togglePerm(value, module, action))}
                    aria-label={`${t(MODULE_KEYS[module])} ${t(ACTION_KEYS[action])}`}
                  />
                </td>
              ))}
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}

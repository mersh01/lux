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
  waiter: "nav.waiter",
  inventory: "nav.inventory",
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
  modules,
}: {
  value: StaffPerms;
  onChange: (next: StaffPerms) => void;
  /** When set, only these modules are shown (admin-enabled venue features). */
  modules?: readonly HotelModule[];
}) {
  const { t } = useApp();
  const shown = (modules?.length ? modules : HOTEL_MODULES).filter((module) =>
    (HOTEL_MODULES as readonly string[]).includes(module),
  ) as HotelModule[];

  return (
    <div className="min-w-0 max-w-full">
      <div className="space-y-3 md:hidden">
        {shown.map((module) => (
          <div key={module} className="rounded-md border border-line bg-surface-muted/60 p-3">
            <p className="text-sm font-semibold">{t(MODULE_KEYS[module])}</p>
            <div className="mt-2 grid grid-cols-2 gap-2">
              {PERM_ACTIONS.map((action) => (
                <label key={action} className="flex items-center gap-2 text-sm">
                  <input
                    type="checkbox"
                    checked={value[module].includes(action)}
                    onChange={() => onChange(togglePerm(value, module, action))}
                    aria-label={`${t(MODULE_KEYS[module])} ${t(ACTION_KEYS[action])}`}
                  />
                  {t(ACTION_KEYS[action])}
                </label>
              ))}
            </div>
          </div>
        ))}
      </div>
      <div className="hidden overflow-x-auto md:block">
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
            {shown.map((module) => (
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
    </div>
  );
}

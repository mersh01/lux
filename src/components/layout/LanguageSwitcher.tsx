"use client";

import { LOCALES, type Locale } from "@/lib/i18n";
import { useApp } from "@/lib/store";

export function LanguageSwitcher({ compact = false }: { compact?: boolean }) {
  const { locale, setLocale, t } = useApp();
  return (
    <label className="flex items-center gap-1 text-xs">
      {compact ? null : <span className="hidden sm:inline opacity-80">{t("lang.label")}</span>}
      <select
        value={locale}
        aria-label={t("lang.label")}
        onChange={(event) => setLocale(event.target.value as Locale)}
        className="h-8 rounded-md border border-current/30 bg-transparent px-2.5 text-xs font-semibold outline-none"
      >
        {LOCALES.map((entry) => (
          <option key={entry.id} value={entry.id}>
            {entry.native}
          </option>
        ))}
      </select>
    </label>
  );
}

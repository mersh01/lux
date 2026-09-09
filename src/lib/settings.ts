export const DEFAULT_SETTINGS = {
  claimRangeKm: 15,
  cityRadiusKm: 40,
  riderPayMin: 35,
  riderPayPercent: 12,
};

export type PlatformSettings = typeof DEFAULT_SETTINGS;

const KEYS = Object.keys(DEFAULT_SETTINGS) as (keyof PlatformSettings)[];

let cache: { at: number; value: PlatformSettings } | null = null;

export function getSettingsSync(): PlatformSettings {
  return cache?.value ?? DEFAULT_SETTINGS;
}

export async function getSettings() {
  if (cache && Date.now() - cache.at < 15_000) return cache.value;
  const { prisma } = await import("./prisma");
  const rows = await prisma.setting.findMany();
  const next = { ...DEFAULT_SETTINGS };
  for (const row of rows) {
    const key = row.key as keyof PlatformSettings;
    if (!KEYS.includes(key)) continue;
    const value = Number(row.value);
    if (Number.isFinite(value) && value > 0) next[key] = value;
  }
  cache = { at: Date.now(), value: next };
  return next;
}

export function setSettingsCache(value: PlatformSettings) {
  cache = { at: Date.now(), value };
}

export function riderPayAmount(total: number, settings: PlatformSettings = getSettingsSync()) {
  return Math.max(settings.riderPayMin, Math.round(total * (settings.riderPayPercent / 100)));
}

export function parseSettingsBody(body: Record<string, unknown>) {
  const next = { ...DEFAULT_SETTINGS };
  for (const key of KEYS) {
    const raw = body[key];
    const value = typeof raw === "number" ? raw : Number(raw);
    if (!Number.isFinite(value) || value <= 0) {
      throw Object.assign(new Error(`settings.invalid`), { status: 400 });
    }
    next[key] = value;
  }
  if (next.claimRangeKm > 80 || next.cityRadiusKm > 120 || next.riderPayPercent > 50) {
    throw Object.assign(new Error("settings.invalid"), { status: 400 });
  }
  return next;
}

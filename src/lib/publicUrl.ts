const PRODUCTION_ORIGIN = "https://lux-smoky-sigma.vercel.app";

function isProtectedPreviewHost(host: string) {
  const h = host.toLowerCase();
  if (h === "lux-smoky-sigma.vercel.app") return false;
  // Branch / team preview URLs require Vercel login — never put these in QR codes.
  return h.endsWith(".vercel.app") || h.includes("vercel.app");
}

/**
 * Public customer-facing origin for QR codes, payment returns, etc.
 * Never returns a Vercel Deployment Protection host.
 */
export function publicAppOrigin(fallback?: string | null) {
  const candidates = [
    process.env.APP_URL,
    process.env.NEXT_PUBLIC_APP_URL,
    fallback,
    PRODUCTION_ORIGIN,
  ];
  for (const raw of candidates) {
    const value = (raw || "").trim().replace(/\/$/, "");
    if (!value) continue;
    try {
      const host = new URL(value).hostname;
      if (isProtectedPreviewHost(host)) continue;
      return value;
    } catch {
      continue;
    }
  }
  return PRODUCTION_ORIGIN;
}

export function publicTableQrUrl(tokenOrPath: string, fallbackOrigin?: string | null) {
  const path = tokenOrPath.startsWith("/") ? tokenOrPath : `/q/${tokenOrPath}`;
  return `${publicAppOrigin(fallbackOrigin)}${path}`;
}

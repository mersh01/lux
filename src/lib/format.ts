export function formatMoney(amount: number, currency: "ETB" | "Br" = "ETB") {
  const value = amount.toFixed(2);
  return currency === "Br" ? `${value} Br` : `ETB ${value}`;
}

export function formatRelativeTime(iso: string) {
  const then = new Date(iso).getTime();
  const now = Date.now();
  const minutes = Math.max(1, Math.round((now - then) / 60000));
  if (minutes < 60) return `${minutes} min ago`;
  const hours = Math.round(minutes / 60);
  if (hours < 24) return `${hours} hour${hours === 1 ? "" : "s"} ago`;
  const days = Math.round(hours / 24);
  return `${days} day${days === 1 ? "" : "s"} ago`;
}

export function badgeLabel(count: number) {
  if (count <= 0) return undefined;
  return count > 9 ? "9+" : String(count);
}

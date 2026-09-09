import Link from "next/link";

export function Logo({
  href = "/",
  light = false,
  compact = false,
}: {
  href?: string;
  light?: boolean;
  compact?: boolean;
}) {
  return (
    <Link href={href} className={`inline-flex items-center gap-2 ${light ? "text-header-ink" : "text-ink"}`}>
      <span
        aria-hidden
        className="grid h-8 w-8 place-items-center rounded-md bg-primary text-[13px] font-bold tracking-[0.12em] text-primary-ink"
      >
        LX
      </span>
      {compact ? (
        <span className="sr-only">Lux</span>
      ) : (
        <span className="hidden text-lg font-semibold tracking-tight sm:inline">Lux</span>
      )}
    </Link>
  );
}

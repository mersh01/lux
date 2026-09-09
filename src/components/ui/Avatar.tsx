export function Avatar({ name, className = "" }: { name?: string | null; className?: string }) {
  const initial = (name?.trim()?.[0] || "L").toUpperCase();
  return (
    <span
      className={`inline-grid h-9 w-9 place-items-center rounded-full bg-primary-soft text-sm font-semibold text-ink ${className}`}
      aria-hidden
    >
      {initial}
    </span>
  );
}

"use client";

import { ImageOff, Search } from "lucide-react";
import type { ReactNode } from "react";
import { Container } from "@/components/ui/Container";
import { StarRating } from "@/components/ui/StarRating";
import type { MsgKey } from "@/lib/i18n";
import { useApp } from "@/lib/store";

export function Card({
  children,
  className = "",
  padded = true,
}: {
  children: ReactNode;
  className?: string;
  padded?: boolean;
}) {
  return (
    <Container padded={padded} className={`relative ${className}`}>
      {children}
    </Container>
  );
}

export function Badge({
  value,
  className = "",
}: {
  value?: string | number;
  className?: string;
}) {
  if (!value) return null;
  return (
    <span
      className={`absolute -top-1.5 -right-1.5 min-w-4.5 h-4.5 px-1 rounded-pill bg-badge text-white text-[10px] font-bold grid place-items-center ${className}`}
    >
      {value}
    </span>
  );
}

export function StatusBadge({
  status,
}: {
  status: "pending" | "pending_payment" | "preparing" | "ready" | "delivering" | "completed" | "cancelled" | RoomLike;
}) {
  const map: Record<string, string> = {
    pending: "bg-warning-soft text-warning border-warning/20",
    pending_payment: "bg-warning-soft text-warning border-warning/20",
    preparing: "bg-warning-soft text-warning border-warning/20",
    ready: "bg-info-soft text-info border-info/20",
    delivering: "bg-primary-soft text-primary border-primary/20",
    completed: "bg-success-soft text-success border-success/20",
    cancelled: "bg-surface-muted text-muted border-line",
    available: "bg-success-soft text-success border-success/20",
    occupied: "bg-info-soft text-info border-info/20",
    cleaning: "bg-warning-soft text-warning border-warning/20",
    maintenance: "bg-surface-muted text-muted border-line",
    confirmed: "bg-primary-soft text-primary border-primary/20",
    "checked-in": "bg-success-soft text-success border-success/20",
    "checked-out": "bg-surface-muted text-muted border-line",
  };
  const { t } = useApp();
  const label = t(`status.${status}` as MsgKey);
  return (
    <span
      className={`inline-flex items-center rounded-md border px-2 py-0.5 text-[11px] font-semibold uppercase tracking-[0.06em] ${map[status] ?? "bg-surface-muted text-muted border-line"}`}
    >
      {label}
    </span>
  );
}

type RoomLike = "available" | "occupied" | "cleaning" | "maintenance" | "confirmed" | "checked-in" | "checked-out";

export function Rating({
  value,
  reviews,
  compact = false,
  myRating,
  onRate,
}: {
  value: number;
  reviews?: number;
  compact?: boolean;
  myRating?: number;
  onRate?: (rating: number) => void;
}) {
  return <StarRating value={value} reviews={reviews} compact={compact} myRating={myRating} onRate={onRate} />;
}

export function QuantityStepper({
  value,
  onChange,
}: {
  value: number;
  onChange: (next: number) => void;
}) {
  return (
    <div className="inline-flex items-center rounded-md border border-line bg-surface text-ink">
      <button
        type="button"
        className="grid h-9 w-9 place-items-center text-lg text-muted transition-colors hover:text-ink"
        onClick={() => onChange(value - 1)}
        aria-label="Decrease quantity"
      >
        −
      </button>
      <span className="min-w-8 text-center text-sm font-semibold">{value}</span>
      <button
        type="button"
        className="grid h-9 w-9 place-items-center text-lg text-muted transition-colors hover:text-ink"
        onClick={() => onChange(value + 1)}
        aria-label="Increase quantity"
      >
        +
      </button>
    </div>
  );
}

export function Chip({
  active,
  children,
  onClick,
}: {
  active?: boolean;
  children: React.ReactNode;
  onClick?: () => void;
}) {
  return (
    <button
      type="button"
      onClick={onClick}
      className={`h-9 px-3.5 rounded-md text-sm whitespace-nowrap border transition-colors ${
        active
          ? "bg-header text-header-ink border-header"
          : "bg-surface text-ink border-line hover:border-ink/30"
      }`}
    >
      {children}
    </button>
  );
}

export function SearchInput({
  value,
  onChange,
  placeholder,
}: {
  value: string;
  onChange: (value: string) => void;
  placeholder: string;
}) {
  return (
    <label className="flex items-center gap-3 rounded-md border border-line bg-surface px-4 h-12 shadow-card">
      <Search size={18} strokeWidth={1.75} className="text-muted" />
      <input
        value={value}
        onChange={(event) => onChange(event.target.value)}
        placeholder={placeholder}
        className="w-full bg-transparent outline-none text-sm text-ink placeholder:text-muted"
      />
      {value ? (
        <button
          type="button"
          aria-label="Clear search"
          className="shrink-0 text-lg leading-none text-muted"
          onClick={() => onChange("")}
        >
          ×
        </button>
      ) : null}
    </label>
  );
}

export function StatCard({
  label,
  value,
  hint,
}: {
  label: string;
  value: string;
  hint?: string;
}) {
  return (
    <Card>
      <p className="text-xs font-medium uppercase tracking-[0.08em] text-muted">{label}</p>
      <p className="mt-2 text-2xl font-semibold tracking-tight text-ink">{value}</p>
      {hint ? <p className="mt-1 text-xs text-muted">{hint}</p> : null}
    </Card>
  );
}

export function EmptyState({
  title,
  body,
  action,
}: {
  title: string;
  body: string;
  action?: ReactNode;
}) {
  return (
    <Card className="text-center py-12 px-6">
      <p className="text-lg font-semibold tracking-tight">{title}</p>
      {body ? <p className="mx-auto mt-2 max-w-md text-sm leading-relaxed text-muted">{body}</p> : null}
      {action ? <div className="mt-5">{action}</div> : null}
    </Card>
  );
}

export function ErrorState({
  title,
  body,
  onRetry,
  retryLabel,
}: {
  title: string;
  body: string;
  onRetry?: () => void;
  retryLabel?: string;
}) {
  return (
    <EmptyState
      title={title}
      body={body}
      action={
        onRetry ? (
          <button
            type="button"
            onClick={onRetry}
            className="inline-flex h-11 items-center rounded-md bg-primary px-4 text-sm font-semibold text-primary-ink"
          >
            {retryLabel ?? "Try again"}
          </button>
        ) : null
      }
    />
  );
}

export function Skeleton({ className = "" }: { className?: string }) {
  return <div className={`lux-skeleton rounded-md ${className}`} />;
}

export function SectionHeader({
  title,
  action,
}: {
  title: string;
  action?: React.ReactNode;
}) {
  return (
    <div className="mb-3 flex items-end justify-between gap-3 md:mb-4">
      <h2 className="text-lg font-semibold tracking-tight md:text-xl">{title}</h2>
      {action}
    </div>
  );
}

export function Photo({
  src,
  alt,
  className = "",
}: {
  src?: string | null;
  alt: string;
  className?: string;
}) {
  if (!src) {
    return (
      <div className={`grid place-items-center bg-surface-muted text-muted ${className}`}>
        <ImageOff size={22} strokeWidth={1.5} />
        <span className="sr-only">{alt}</span>
      </div>
    );
  }
  return <img src={src} alt={alt} className={`object-cover ${className}`} loading="lazy" />;
}

export function Steps({
  steps,
  current,
}: {
  steps: string[];
  current: number;
}) {
  return (
    <ol className="mb-6 grid grid-cols-4 gap-2">
      {steps.map((label, index) => {
        const active = index === current;
        const done = index < current;
        return (
          <li key={label} className="min-w-0">
            <div className={`h-1 rounded-pill ${done || active ? "bg-primary" : "bg-line"}`} />
            <p className={`mt-2 truncate text-[11px] font-medium ${active ? "text-ink" : "text-muted"}`}>
              {index + 1}. {label}
            </p>
          </li>
        );
      })}
    </ol>
  );
}

export function Timeline({
  steps,
  current,
}: {
  steps: { id: string; label: string }[];
  current: string;
}) {
  const index = Math.max(0, steps.findIndex((step) => step.id === current));
  return (
    <ol className="space-y-3">
      {steps.map((step, i) => {
        const done = i < index;
        const active = i === index;
        return (
          <li key={step.id} className="flex items-center gap-3">
            <span
              className={`grid h-6 w-6 place-items-center rounded-full text-[10px] font-bold ${
                done || active ? "bg-primary text-primary-ink" : "border border-line text-muted"
              }`}
            >
              {done ? "✓" : i + 1}
            </span>
            <span className={`text-sm ${active ? "font-semibold text-ink" : "text-muted"}`}>{step.label}</span>
          </li>
        );
      })}
    </ol>
  );
}

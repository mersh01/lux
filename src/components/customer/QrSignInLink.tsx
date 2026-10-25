"use client";

import Link from "next/link";
import { UserRound } from "lucide-react";
import { useRouter } from "next/navigation";
import { useState } from "react";
import { useApp } from "@/lib/store";
import type { MouseEvent, ReactNode } from "react";

export function QrSignInLink({ href, className, children }: {
  href: string;
  className?: string;
  children: ReactNode;
}) {
  const { user, logout } = useApp();
  const router = useRouter();
  const [open, setOpen] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const guest = user?.email.endsWith("@guest.lux");

  async function openSignIn(event: MouseEvent<HTMLAnchorElement>) {
    if (!guest) return;
    event.preventDefault();
    setError(null);
    try {
      await logout();
      router.push(href);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Unable to sign out");
    }
  }

  return (
    <div className="relative">
      <button
        type="button"
        aria-label="Profile"
        aria-expanded={open}
        onClick={() => setOpen((value) => !value)}
        className={className}
      >
        <UserRound size={18} strokeWidth={1.75} />
      </button>
      {open ? (
        <div className="absolute right-0 top-full z-30 mt-2 rounded-md border border-line bg-surface p-2 shadow-card">
          <Link href={href} className="block whitespace-nowrap rounded px-3 py-2 text-sm font-semibold text-ink hover:bg-surface-muted" onClick={(event) => void openSignIn(event)}>
            {children}
          </Link>
          {error ? <p className="max-w-48 px-3 py-1 text-xs text-badge">{error}</p> : null}
        </div>
      ) : null}
    </div>
  );
}

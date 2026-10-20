"use client";

import Link from "next/link";
import { AccountProfile } from "@/components/account/AccountProfile";
import { useApp } from "@/lib/store";

export default function AdminProfilePage() {
  const { t } = useApp();
  return (
    <AccountProfile
      extras={
        <p className="mt-4 text-sm">
          <Link href="/admin/settings" className="font-semibold text-primary">
            {t("settings.title")}
          </Link>
        </p>
      }
    />
  );
}

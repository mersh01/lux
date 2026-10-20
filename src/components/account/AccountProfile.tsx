"use client";

import { useRouter } from "next/navigation";
import { useState, type ReactNode } from "react";
import { AppHeader } from "@/components/layout/AppShell";
import { Button } from "@/components/ui/Button";
import { Card } from "@/components/ui/Primitives";
import { Field } from "@/components/ui/Fields";
import { api } from "@/lib/api";
import { useApp } from "@/lib/store";

export function AccountProfile({ extras }: { extras?: ReactNode }) {
  const { user, logout, refresh, t } = useApp();
  const router = useRouter();
  const [message, setMessage] = useState<string | null>(null);

  return (
    <>
      <div className="-mx-4 -mt-4 mb-4 lg:-mx-6">
        <AppHeader title={t("profile.title")} />
      </div>
      <Card>
        <form
          className="space-y-3"
          onSubmit={async (event) => {
            event.preventDefault();
            const form = new FormData(event.currentTarget);
            await api("/api/auth/me", {
              method: "PATCH",
              body: JSON.stringify({
                name: String(form.get("name")),
                phone: String(form.get("phone")),
                address: String(form.get("address")),
              }),
            });
            await refresh();
            setMessage("saved");
          }}
        >
          <Field name="name" label={t("profile.name")} defaultValue={user?.name} required />
          <Field label={t("profile.email")} value={user?.email} readOnly />
          <Field name="phone" label={t("profile.phone")} defaultValue={user?.phone} />
          <Field name="address" label={t("profile.address")} defaultValue={user?.address} />
          {message ? <p className="text-sm text-success">{t("profile.saved")}</p> : null}
          <Button className="w-full">{t("profile.save")}</Button>
        </form>
        {extras}
        <Button
          className="mt-4 w-full"
          variant="secondary"
          onClick={async () => {
            await logout();
            router.push("/");
          }}
        >
          {t("profile.signOut")}
        </Button>
      </Card>
    </>
  );
}

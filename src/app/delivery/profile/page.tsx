"use client";

import { useRouter } from "next/navigation";
import { AppHeader } from "@/components/layout/AppShell";
import { Button } from "@/components/ui/Button";
import { Card } from "@/components/ui/Primitives";
import { useApp } from "@/lib/store";

export default function DeliveryProfilePage() {
  const { user, logout, t } = useApp();
  const router = useRouter();
  return (
    <>
      <div className="-mx-4 -mt-4 mb-4 lg:-mx-6">
        <AppHeader title={t("profile.title")} />
      </div>
      <Card>
        <h2 className="text-xl font-bold">{user?.name}</h2>
        <p className="text-sm text-muted">{user?.phone}</p>
        <p className="text-sm text-muted">{user?.email}</p>
        <Button
          className="mt-6 w-full"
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

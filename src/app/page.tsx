"use client";

import { Suspense, useState } from "react";
import { useRouter, useSearchParams } from "next/navigation";
import { Logo } from "@/components/brand/Logo";
import { Button } from "@/components/ui/Button";
import { Card } from "@/components/ui/Primitives";
import { Field, FormError } from "@/components/ui/Fields";
import { LanguageSwitcher } from "@/components/layout/LanguageSwitcher";
import { errorText } from "@/lib/errorText";
import { useApp } from "@/lib/store";
import { homePath, type Role } from "@/lib/types";

/** Honor ?next= for the signed-in role (e.g. /hotel/promotions?paid=… after Chapa). */
function resolvePostLoginPath(role: Role, nextPath: string) {
  if (!nextPath.startsWith("/") || nextPath.startsWith("//")) return homePath(role);
  if (role === "customer" && (nextPath.startsWith("/q/") || nextPath.startsWith("/customer"))) {
    return nextPath;
  }
  if ((role === "hotel_owner" || role === "hotel_staff") && nextPath.startsWith("/hotel")) {
    return nextPath;
  }
  if (role === "admin" && nextPath.startsWith("/admin")) return nextPath;
  if (role === "delivery" && nextPath.startsWith("/delivery")) return nextPath;
  return homePath(role);
}

export default function WelcomePage() {
  return (
    <Suspense fallback={<div className="grid min-h-dvh place-items-center bg-bg text-muted">…</div>}>
      <WelcomeInner />
    </Suspense>
  );
}

function WelcomeInner() {
  const { ready, needsSetup, user, login, register, setupAdmin, logout, t } = useApp();
  const router = useRouter();
  const search = useSearchParams();
  const nextPath = search.get("next") || "";
  const [mode, setMode] = useState<"login" | "register">("login");
  const [error, setError] = useState<string | null>(null);
  const [info, setInfo] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);

  if (!ready) return <div className="grid min-h-dvh place-items-center bg-bg text-muted">{t("auth.loading")}</div>;

  async function onSetup(form: FormData) {
    setBusy(true);
    setError(null);
    setInfo(null);
    try {
      const created = await setupAdmin({
        name: String(form.get("name")),
        email: String(form.get("email")),
        password: String(form.get("password")),
      });
      router.push(homePath(created.role));
    } catch (err) {
      setError(err instanceof Error ? err.message : t("ui.errorBody"));
    } finally {
      setBusy(false);
    }
  }

  async function onLogin(form: FormData) {
    setBusy(true);
    setError(null);
    setInfo(null);
    try {
      const signedIn = await login(String(form.get("email")), String(form.get("password")));
      const dest = resolvePostLoginPath(signedIn.role, nextPath);
      router.push(dest);
    } catch (err) {
      setError(errorText(err, t));
    } finally {
      setBusy(false);
    }
  }

  async function onRegister(form: FormData) {
    setBusy(true);
    setError(null);
    setInfo(null);
    try {
      const result = await register({
        name: String(form.get("name")),
        email: String(form.get("email")),
        password: String(form.get("password")),
        phone: String(form.get("phone") || ""),
        role: "customer",
      });
      if ("passwordSentViaTelegram" in result) {
        setMode("login");
        setInfo(t("auth.passwordSentTelegram"));
        return;
      }
      router.push(resolvePostLoginPath(result.role, nextPath));
    } catch (err) {
      setError(errorText(err, t));
    } finally {
      setBusy(false);
    }
  }

  return (
    <div className="grid min-h-dvh bg-bg md:grid-cols-2">
      <section className="relative hidden overflow-hidden bg-header px-8 py-10 text-header-ink md:flex md:flex-col md:justify-between lg:px-10 lg:py-12">
        <Logo href="/" light />
        <div className="max-w-md">
          <p className="text-xs font-semibold uppercase tracking-[0.2em] text-primary">{t("auth.platform")}</p>
          <h1 className="mt-4 text-4xl font-semibold leading-tight tracking-tight lg:text-5xl">{t("auth.tagline")}</h1>
          <p className="mt-4 text-sm leading-relaxed text-header-ink/70">{t("auth.blurb")}</p>
        </div>
        <p className="text-sm text-header-ink/50">{t("brand.subtitle")}</p>
      </section>
      <section className="flex flex-col px-4 py-6 sm:px-8 sm:py-8">
        <div className="mb-6 flex items-center justify-between md:justify-end lg:mb-8">
          <div className="md:hidden">
            <Logo href="/" />
          </div>
          <LanguageSwitcher compact />
        </div>
        <div className="mx-auto w-full max-w-md flex-1">
          <h2 className="mb-6 text-2xl font-semibold tracking-tight md:hidden">{t("auth.tagline")}</h2>
        {needsSetup ? (
          <Card>
            <h2 className="text-lg font-semibold tracking-tight">{t("auth.createAdmin")}</h2>
            <p className="mt-1 text-sm text-muted">{t("auth.createAdminBody")}</p>
            <form
              className="mt-4 space-y-3"
              onSubmit={(event) => {
                event.preventDefault();
                void onSetup(new FormData(event.currentTarget));
              }}
            >
              <Field name="name" label={t("auth.fullName")} required />
              <Field name="email" type="email" label={t("profile.email")} required />
              <Field name="password" type="password" label={t("auth.password")} minLength={8} required />
              <FormError message={error} />
              <Button className="w-full" disabled={busy}>
                {busy ? t("auth.creating") : t("auth.createAdminCta")}
              </Button>
            </form>
          </Card>
        ) : (
          <Card>
            {user ? (
              <div className="mb-4 rounded-md bg-surface-muted p-3 text-sm">
                {t("auth.signedInAs")} {user.name} ({user.role.replaceAll("_", " ")})
                <div className="mt-3 flex gap-2">
                  <Button size="sm" onClick={() => router.push(homePath(user.role))}>
                    {t("auth.continue")}
                  </Button>
                  <Button size="sm" variant="secondary" onClick={() => void logout()}>
                    {t("profile.signOut")}
                  </Button>
                </div>
              </div>
            ) : null}
            {!user ? (
              <p className="mb-4 text-center">
                <a href="/customer/reviews" className="text-sm font-medium text-primary hover:underline">
                  {t("auth.browseReviews")}
                </a>
              </p>
            ) : null}
            <div className="mb-5 grid grid-cols-2 gap-2">
              <Button
                size="sm"
                variant={mode === "login" ? "primary" : "secondary"}
                onClick={() => {
                  setMode("login");
                  setError(null);
                }}
              >
                {t("auth.signIn")}
              </Button>
              <Button
                size="sm"
                variant={mode === "register" ? "primary" : "secondary"}
                onClick={() => {
                  setMode("register");
                  setError(null);
                  setInfo(null);
                }}
              >
                {t("auth.createAccount")}
              </Button>
            </div>
            {mode === "login" ? (
              <form
                className="space-y-3"
                onSubmit={(event) => {
                  event.preventDefault();
                  void onLogin(new FormData(event.currentTarget));
                }}
              >
                {info ? <p className="rounded-md bg-primary-soft px-3 py-2 text-sm text-ink">{info}</p> : null}
                <Field name="email" type="email" label={t("profile.email")} required />
                <Field name="password" type="password" label={t("auth.password")} required />
                <FormError message={error} />
                <Button className="w-full" disabled={busy}>
                  {busy ? t("auth.signingIn") : t("auth.signIn")}
                </Button>
                <p className="text-xs text-muted">{t("auth.loginTelegramHint")}</p>
              </form>
            ) : (
              <form
                className="space-y-3"
                onSubmit={(event) => {
                  event.preventDefault();
                  void onRegister(new FormData(event.currentTarget));
                }}
              >
                <Field name="name" label={t("auth.fullName")} required />
                <Field name="email" type="email" label={t("profile.email")} required />
                <Field name="phone" label={t("profile.phone")} />
                <Field name="password" type="password" label={t("auth.password")} minLength={8} required />
                <p className="text-xs text-muted">{t("auth.staffHint")}</p>
                <p className="text-xs text-muted">{t("auth.registerTelegramHint")}</p>
                <FormError message={error} />
                <Button className="w-full" disabled={busy}>
                  {busy ? t("auth.creating") : t("auth.createAccount")}
                </Button>
              </form>
            )}
          </Card>
        )}
        </div>
      </section>
    </div>
  );
}

"use client";

import { Suspense, useEffect, useMemo, useState } from "react";
import { useSearchParams } from "next/navigation";
import { AppHeader } from "@/components/layout/AppShell";
import { Button } from "@/components/ui/Button";
import { Card, EmptyState } from "@/components/ui/Primitives";
import { Field, ImageField, SelectField, TextAreaField } from "@/components/ui/Fields";
import { Modal } from "@/components/ui/Modal";
import { api } from "@/lib/api";
import { errorText } from "@/lib/errorText";
import { pickLocalized } from "@/lib/i18n";
import { useApp, useQuery } from "@/lib/store";
import type { MenuItem, Promotion } from "@/lib/types";

type PromoPricing = {
  promoPricePerDay: number;
  promoMinDays: number;
  promoMaxDays: number;
};

type CreateResult = Promotion & { checkoutUrl?: string; cost?: number; days?: number };

function toDatetimeLocal(value?: string, extraMs = 0) {
  const date = value ? new Date(value) : new Date();
  if (Number.isNaN(date.getTime())) return "";
  const shifted = new Date(date.getTime() + extraMs);
  const local = new Date(shifted.getTime() - shifted.getTimezoneOffset() * 60_000);
  return local.toISOString().slice(0, 16);
}

function fromDatetimeLocal(value: FormDataEntryValue | null) {
  const raw = String(value || "").trim();
  if (!raw) return "";
  const date = new Date(raw);
  return Number.isNaN(date.getTime()) ? raw : date.toISOString();
}

function dayCount(startsAt: string, endsAt: string) {
  const start = new Date(startsAt).getTime();
  const end = new Date(endsAt).getTime();
  if (!Number.isFinite(start) || !Number.isFinite(end) || end <= start) return 0;
  return Math.max(1, Math.ceil((end - start) / (1000 * 60 * 60 * 24)));
}

function statusLabel(
  promo: Promotion,
  t: (k: "promo.payPending" | "promo.payFailed" | "promo.expired" | "promo.live" | "promo.scheduled" | "promo.off") => string,
) {
  const now = Date.now();
  if (promo.paymentStatus === "pending") return t("promo.payPending");
  if (promo.paymentStatus === "failed") return t("promo.payFailed");
  if (promo.active && new Date(promo.endsAt).getTime() < now) return t("promo.expired");
  if (promo.active && new Date(promo.startsAt).getTime() <= now) return t("promo.live");
  if (promo.active) return t("promo.scheduled");
  return t("promo.off");
}

export default function HotelPromotionsPage() {
  return (
    <Suspense fallback={<div className="lux-skeleton h-64 rounded-lg" />}>
      <HotelPromotionsInner />
    </Suspense>
  );
}

function HotelPromotionsInner() {
  const { locale, t } = useApp();
  const searchParams = useSearchParams();
  const paidId = searchParams.get("paid");
  const { data: promos, reload } = useQuery<Promotion[]>("/api/promotions?mine=1");
  const { data: pricing } = useQuery<PromoPricing>("/api/settings");
  const { data: menu } = useQuery<MenuItem[]>("/api/menu");
  const [showAdd, setShowAdd] = useState(false);
  const [image, setImage] = useState("");
  const [promoType, setPromoType] = useState<"restaurant" | "menu">("restaurant");
  const [startsAt, setStartsAt] = useState(() => toDatetimeLocal(undefined, -60_000));
  const [endsAt, setEndsAt] = useState(() =>
    toDatetimeLocal(undefined, (pricing?.promoMinDays || 1) * 24 * 60 * 60 * 1000),
  );
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const [banner, setBanner] = useState<string | null>(null);

  const pricePerDay = pricing?.promoPricePerDay ?? 50;
  const minDays = pricing?.promoMinDays ?? 1;
  const maxDays = pricing?.promoMaxDays ?? 30;
  const days = useMemo(() => dayCount(startsAt, endsAt), [startsAt, endsAt]);
  const cost = days * pricePerDay;

  useEffect(() => {
    if (!paidId) return;
    let cancelled = false;
    void api<Promotion>(`/api/promotions/${paidId}/pay`)
      .then(async (promo) => {
        if (cancelled) return;
        if (promo.paymentStatus === "paid") setBanner(t("promo.paySuccess"));
        else if (promo.paymentStatus === "failed") setBanner(t("promo.payFailed"));
        else setBanner(t("promo.payPending"));
        await reload();
      })
      .catch(() => {
        if (!cancelled) setBanner(t("promo.payPending"));
      });
    return () => {
      cancelled = true;
    };
  }, [paidId, reload, t]);

  // Re-check Chapa for any stuck pending/failed promos (e.g. paid before return-URL fix).
  useEffect(() => {
    if (!promos?.length || paidId) return;
    const stuck = promos.filter(
      (promo) => promo.paymentStatus === "pending" || promo.paymentStatus === "failed",
    );
    if (!stuck.length) return;
    let cancelled = false;
    void (async () => {
      let changed = false;
      for (const promo of stuck) {
        try {
          const next = await api<Promotion>(`/api/promotions/${promo.id}/pay`);
          if (next.paymentStatus === "paid") changed = true;
        } catch {
          /* keep pending */
        }
      }
      if (!cancelled && changed) {
        setBanner(t("promo.paySuccess"));
        await reload();
      }
    })();
    return () => {
      cancelled = true;
    };
  }, [promos, paidId, reload, t]);

  async function payAgain(promo: Promotion) {
    setBusy(true);
    setError(null);
    try {
      const result = await api<{ checkoutUrl: string }>(`/api/promotions/${promo.id}/pay`, {
        method: "POST",
        body: "{}",
      });
      if (result.checkoutUrl) {
        window.location.href = result.checkoutUrl;
        return;
      }
      await reload();
    } catch (err) {
      setError(errorText(err, t));
    } finally {
      setBusy(false);
    }
  }

  return (
    <>
      <div className="-mx-4 -mt-4 mb-4 lg:-mx-6">
        <AppHeader title={t("nav.promos")} />
      </div>

      {banner ? (
        <p className="mb-4 rounded-md border border-line bg-surface px-3 py-2 text-sm">{banner}</p>
      ) : null}
      {error ? <p className="mb-4 text-sm text-badge">{error}</p> : null}

      <div className="mb-4 flex flex-wrap items-center justify-between gap-3">
        <p className="text-sm text-muted">
          {t("promo.ownerHelp", {
            price: String(pricePerDay),
            min: String(minDays),
            max: String(maxDays),
          })}
        </p>
        <Button type="button" onClick={() => setShowAdd(true)}>
          {t("hotel.promoAdd")}
        </Button>
      </div>

      <Modal open={showAdd} title={t("hotel.promoAdd")} wide onClose={() => setShowAdd(false)}>
        <form
          className="grid gap-3 md:grid-cols-2"
          onSubmit={async (event) => {
            event.preventDefault();
            const formEl = event.currentTarget;
            const form = new FormData(formEl);
            setError(null);
            setBusy(true);
            try {
              const result = await api<CreateResult>("/api/promotions", {
                method: "POST",
                body: JSON.stringify({
                  type: promoType,
                  menuItemId:
                    promoType === "menu" ? String(form.get("menuItemId") || "") || null : null,
                  title: String(form.get("title")),
                  titleAm: String(form.get("titleAm")),
                  titleOm: String(form.get("titleOm")),
                  body: String(form.get("body")),
                  bodyAm: String(form.get("bodyAm")),
                  bodyOm: String(form.get("bodyOm")),
                  image,
                  startsAt: fromDatetimeLocal(startsAt),
                  endsAt: fromDatetimeLocal(endsAt),
                }),
              });
              if (result.checkoutUrl) {
                window.location.href = result.checkoutUrl;
                return;
              }
              formEl.reset();
              setImage("");
              setShowAdd(false);
              await reload();
            } catch (err) {
              setError(errorText(err, t));
            } finally {
              setBusy(false);
            }
          }}
        >
          <SelectField
            label={t("promo.type")}
            value={promoType}
            onChange={(event) => setPromoType(event.target.value as "restaurant" | "menu")}
          >
            <option value="restaurant">{t("promo.typeRestaurant")}</option>
            <option value="menu">{t("promo.typeMenu")}</option>
          </SelectField>
          {promoType === "menu" ? (
            <SelectField name="menuItemId" label={t("promo.menuItem")} required>
              <option value="">{t("promo.menuNone")}</option>
              {(menu ?? []).map((item) => (
                <option key={item.id} value={item.id}>
                  {pickLocalized(locale, item.name, item.nameAm, item.nameOm)} · {item.price}
                </option>
              ))}
            </SelectField>
          ) : (
            <div />
          )}
          <Field name="title" label={t("hotel.promoTitle")} required />
          <Field name="titleAm" label="Amharic title" />
          <Field name="titleOm" label="Afaan Oromoo title" />
          <Field
            type="datetime-local"
            label={t("promo.starts")}
            value={startsAt}
            onChange={(event) => setStartsAt(event.target.value)}
            required
          />
          <Field
            type="datetime-local"
            label={t("promo.ends")}
            value={endsAt}
            onChange={(event) => setEndsAt(event.target.value)}
            required
          />
          <div className="md:col-span-2">
            <TextAreaField name="body" label={t("hotel.promoBody")} />
          </div>
          <TextAreaField name="bodyAm" label="Amharic details" />
          <TextAreaField name="bodyOm" label="Afaan Oromoo details" />
          <div className="md:col-span-2">
            <ImageField label={t("hotel.promoImage")} value={image} onChange={setImage} />
          </div>
          <div className="rounded-md border border-line bg-surface-muted/50 px-3 py-3 text-sm md:col-span-2">
            <p className="font-semibold">{t("promo.costTitle")}</p>
            <p className="mt-1 text-muted">
              {days > 0
                ? t("promo.costLine", {
                    days: String(days),
                    price: String(pricePerDay),
                    total: String(cost),
                  })
                : t("promo.invalidDates")}
            </p>
            {days > 0 && (days < minDays || days > maxDays) ? (
              <p className="mt-1 text-badge">
                {t("promo.daysRange", { min: String(minDays), max: String(maxDays) })}
              </p>
            ) : null}
          </div>
          {error ? <p className="text-sm text-badge md:col-span-2">{error}</p> : null}
          <Button className="md:col-span-2" disabled={busy || days < minDays || days > maxDays}>
            {busy ? t("auth.loading") : t("promo.paySubmit")}
          </Button>
        </form>
      </Modal>

      {!promos?.length ? (
        <EmptyState title={t("nav.promos")} body={t("promo.ownerEmpty")} />
      ) : (
        <div className="grid gap-3">
          {promos.map((promo) => (
            <Card key={promo.id}>
              <div className="flex flex-wrap items-start gap-3">
                {promo.image ? (
                  // eslint-disable-next-line @next/next/no-img-element
                  <img src={promo.image} alt="" className="size-16 rounded-md object-cover" />
                ) : (
                  <div className="size-16 rounded-md bg-header" />
                )}
                <div className="min-w-0 flex-1">
                  <div className="flex flex-wrap items-center gap-2">
                    <p className="font-semibold">
                      {pickLocalized(locale, promo.title, promo.titleAm, promo.titleOm)}
                    </p>
                    <span className="rounded-md border border-line px-2 py-0.5 text-[11px] font-semibold uppercase tracking-wide">
                      {statusLabel(promo, t)}
                    </span>
                    <span className="text-xs text-muted">
                      {t(`promo.type${promo.type === "menu" ? "Menu" : "Restaurant"}` as "promo.typeRestaurant")}
                    </span>
                  </div>
                  <p className="mt-1 text-sm text-muted">
                    {new Date(promo.startsAt).toLocaleString()} → {new Date(promo.endsAt).toLocaleString()}
                  </p>
                  {promo.paidAmount ? (
                    <p className="mt-1 text-sm text-muted">
                      {t("promo.amountPaid", { amount: String(promo.paidAmount) })}
                    </p>
                  ) : null}
                </div>
                <div className="flex flex-wrap gap-2">
                  {(promo.paymentStatus === "pending" || promo.paymentStatus === "failed") && (
                    <Button
                      type="button"
                      size="sm"
                      disabled={busy}
                      onClick={() => void payAgain(promo)}
                    >
                      {t("promo.payAgain")}
                    </Button>
                  )}
                  {promo.paymentStatus !== "paid" ? (
                    <Button
                      type="button"
                      size="sm"
                      variant="danger"
                      disabled={busy}
                      onClick={async () => {
                        setBusy(true);
                        try {
                          await api(`/api/promotions/${promo.id}`, { method: "DELETE" });
                          await reload();
                        } catch (err) {
                          setError(errorText(err, t));
                        } finally {
                          setBusy(false);
                        }
                      }}
                    >
                      {t("hotel.promoRemove")}
                    </Button>
                  ) : null}
                </div>
              </div>
            </Card>
          ))}
        </div>
      )}
    </>
  );
}

"use client";

import { useState } from "react";
import { AppHeader } from "@/components/layout/AppShell";
import { Button } from "@/components/ui/Button";
import { Card, EmptyState } from "@/components/ui/Primitives";
import { Field, ImageField, SelectField, TextAreaField } from "@/components/ui/Fields";
import { api } from "@/lib/api";
import { errorText } from "@/lib/errorText";
import { pickLocalized } from "@/lib/i18n";
import { useApp, useQuery } from "@/lib/store";
import type { Hotel, Promotion } from "@/lib/types";

const TWO_WEEKS = 14 * 24 * 60 * 60 * 1000;

function toDatetimeLocal(value?: string, extraMs = 0) {
  const date = value ? new Date(value) : new Date();
  if (Number.isNaN(date.getTime())) return "";
  const shifted = new Date(date.getTime() + extraMs);
  const local = new Date(shifted.getTime() - shifted.getTimezoneOffset() * 60_000);
  return local.toISOString().slice(0, 16);
}

function formatWhen(value: string) {
  if (!value) return "—";
  const date = new Date(value);
  if (Number.isNaN(date.getTime())) return "—";
  return date.toLocaleString();
}

export default function AdminPromosPage() {
  const { locale, t } = useApp();
  const { data: promos, reload } = useQuery<Promotion[]>("/api/promotions?all=1");
  const { data: hotels } = useQuery<Hotel[]>("/api/hotels");
  const [image, setImage] = useState("");
  const [error, setError] = useState<string | null>(null);

  return (
    <>
      <div className="-mx-4 -mt-4 mb-4 lg:-mx-6">
        <AppHeader title={t("nav.promos")} />
      </div>
      <Card className="mb-6">
        <h2 className="font-bold">{t("hotel.promoAdd")}</h2>
        <form
          className="mt-3 grid gap-3 md:grid-cols-2"
          onSubmit={async (event) => {
            event.preventDefault();
            const formEl = event.currentTarget;
            const form = new FormData(formEl);
            setError(null);
            try {
              await api("/api/promotions", {
                method: "POST",
                body: JSON.stringify({
                  hotelId: String(form.get("hotelId")),
                  title: String(form.get("title")),
                  titleAm: String(form.get("titleAm")),
                  titleOm: String(form.get("titleOm")),
                  body: String(form.get("body")),
                  bodyAm: String(form.get("bodyAm")),
                  bodyOm: String(form.get("bodyOm")),
                  image,
                  startsAt: String(form.get("startsAt")),
                  endsAt: String(form.get("endsAt")),
                  active: form.get("active") === "on",
                }),
              });
              setImage("");
              formEl.reset();
              await reload();
            } catch (err) {
              setError(errorText(err, t));
            }
          }}
        >
          <SelectField name="hotelId" label={t("promo.hotel")} required>
            <option value="">{t("promo.hotel")}</option>
            {(hotels ?? []).map((hotel) => (
              <option key={hotel.id} value={hotel.id}>
                {pickLocalized(locale, hotel.name, hotel.nameAm, hotel.nameOm)}
              </option>
            ))}
          </SelectField>
          <Field name="title" label={t("hotel.promoTitle")} required />
          <Field name="titleAm" label="Amharic title" />
          <Field name="titleOm" label="Afaan Oromoo title" />
          <Field name="startsAt" type="datetime-local" label={t("promo.starts")} defaultValue={toDatetimeLocal()} required />
          <Field name="endsAt" type="datetime-local" label={t("promo.ends")} defaultValue={toDatetimeLocal(undefined, TWO_WEEKS)} required />
          <div className="md:col-span-2">
            <TextAreaField name="body" label={t("hotel.promoBody")} />
          </div>
          <TextAreaField name="bodyAm" label="Amharic details" />
          <TextAreaField name="bodyOm" label="Afaan Oromoo details" />
          <div className="md:col-span-2">
            <ImageField label={t("hotel.promoImage")} value={image} onChange={setImage} />
          </div>
          <label className="flex items-center gap-2 text-sm font-medium">
            <input type="checkbox" name="active" defaultChecked className="size-4 accent-primary" />
            {t("promo.active")}
          </label>
          {error ? <p className="text-sm text-badge md:col-span-2">{error}</p> : null}
          <Button className="md:col-span-2">{t("hotel.promoAdd")}</Button>
        </form>
      </Card>
      {!promos?.length ? (
        <EmptyState title={t("nav.promos")} body="Set a restaurant, image, start time, and end time." />
      ) : (
        <div className="grid gap-4 md:grid-cols-2">
          {promos.map((promo) => (
            <PromoAdminCard key={promo.id} promo={promo} hotels={hotels ?? []} onChanged={reload} />
          ))}
        </div>
      )}
    </>
  );
}

function PromoAdminCard({
  promo,
  hotels,
  onChanged,
}: {
  promo: Promotion;
  hotels: Hotel[];
  onChanged: () => Promise<unknown>;
}) {
  const { locale, t } = useApp();
  const [editing, setEditing] = useState(false);
  const [image, setImage] = useState(promo.image || "");
  const [error, setError] = useState<string | null>(null);
  const title = pickLocalized(locale, promo.title, promo.titleAm, promo.titleOm);
  const hotel = pickLocalized(locale, promo.hotelName ?? "", promo.hotelNameAm, promo.hotelNameOm);
  const body = pickLocalized(locale, promo.body, promo.bodyAm, promo.bodyOm);
  const now = Date.now();
  const live = promo.active && new Date(promo.startsAt).getTime() <= now && new Date(promo.endsAt).getTime() >= now;

  return (
    <Card padded={false}>
      <div className="relative h-44 overflow-hidden">
        {promo.image ? (
          <img src={promo.image} alt="" className="absolute inset-0 h-full w-full object-cover" />
        ) : (
          <div className="absolute inset-0 bg-header" />
        )}
        <div className="absolute inset-0 bg-gradient-to-t from-black/85 via-black/40 to-black/15" />
        <div
          className="relative z-10 flex h-full flex-col justify-end p-4 text-white"
          style={{ textShadow: "0 1px 2px rgba(0,0,0,0.9), 0 8px 20px rgba(0,0,0,0.65)" }}
        >
          {hotel ? <p className="text-[11px] font-semibold uppercase tracking-[0.12em]">{hotel}</p> : null}
          <p className="mt-1 text-lg font-semibold leading-tight">{title}</p>
          {body ? <p className="mt-1 line-clamp-2 text-sm text-white/95">{body}</p> : null}
        </div>
      </div>
      <div className="p-4">
        <p className="text-sm text-muted">
          {t("promo.starts")} {formatWhen(promo.startsAt)} · {t("promo.ends")} {formatWhen(promo.endsAt)}
        </p>
        <p className="mt-1 text-sm font-medium">{live ? t("promo.active") : t("comingSoon")}</p>
        <div className="mt-3 flex flex-wrap gap-2">
          <Button type="button" variant="secondary" size="sm" onClick={() => setEditing((value) => !value)}>
            {editing ? t("hotel.closeForm") : t("hotel.edit")}
          </Button>
          <Button
            type="button"
            variant="secondary"
            size="sm"
            onClick={async () => {
              await api(`/api/promotions/${promo.id}`, { method: "DELETE" });
              await onChanged();
            }}
          >
            {t("hotel.promoRemove")}
          </Button>
        </div>
        {editing ? (
          <form
            className="mt-4 grid gap-3"
            onSubmit={async (event) => {
              event.preventDefault();
              const form = new FormData(event.currentTarget);
              setError(null);
              try {
                await api(`/api/promotions/${promo.id}`, {
                  method: "PATCH",
                  body: JSON.stringify({
                    hotelId: String(form.get("hotelId")),
                    title: String(form.get("title")),
                    titleAm: String(form.get("titleAm")),
                    titleOm: String(form.get("titleOm")),
                    body: String(form.get("body")),
                    bodyAm: String(form.get("bodyAm")),
                    bodyOm: String(form.get("bodyOm")),
                    image,
                    startsAt: String(form.get("startsAt")),
                    endsAt: String(form.get("endsAt")),
                    active: form.get("active") === "on",
                  }),
                });
                setEditing(false);
                await onChanged();
              } catch (err) {
                setError(errorText(err, t));
              }
            }}
          >
            <SelectField name="hotelId" label={t("promo.hotel")} defaultValue={promo.hotelId} required>
              {hotels.map((place) => (
                <option key={place.id} value={place.id}>
                  {pickLocalized(locale, place.name, place.nameAm, place.nameOm)}
                </option>
              ))}
            </SelectField>
            <Field name="title" label={t("hotel.promoTitle")} defaultValue={promo.title} required />
            <Field name="titleAm" label="Amharic title" defaultValue={promo.titleAm} />
            <Field name="titleOm" label="Afaan Oromoo title" defaultValue={promo.titleOm} />
            <Field
              name="startsAt"
              type="datetime-local"
              label={t("promo.starts")}
              defaultValue={toDatetimeLocal(promo.startsAt)}
              required
            />
            <Field
              name="endsAt"
              type="datetime-local"
              label={t("promo.ends")}
              defaultValue={toDatetimeLocal(promo.endsAt)}
              required
            />
            <TextAreaField name="body" label={t("hotel.promoBody")} defaultValue={promo.body} />
            <TextAreaField name="bodyAm" label="Amharic details" defaultValue={promo.bodyAm} />
            <TextAreaField name="bodyOm" label="Afaan Oromoo details" defaultValue={promo.bodyOm} />
            <ImageField label={t("hotel.promoImage")} value={image} onChange={setImage} />
            <label className="flex items-center gap-2 text-sm font-medium">
              <input type="checkbox" name="active" defaultChecked={promo.active} className="size-4 accent-primary" />
              {t("promo.active")}
            </label>
            {error ? <p className="text-sm text-badge">{error}</p> : null}
            <Button>{t("hotel.saveChanges")}</Button>
          </form>
        ) : null}
      </div>
    </Card>
  );
}

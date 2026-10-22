"use client";

import { useMemo, useState } from "react";
import { PromoMenuFields } from "@/components/admin/PromoMenuFields";
import { AppHeader } from "@/components/layout/AppShell";
import { Button } from "@/components/ui/Button";
import { DataPagination, DataTable, DataTableToolbar, type DataColumn, type DataFilter } from "@/components/ui/DataTable";
import { Field, ImageField, SelectField, TextAreaField } from "@/components/ui/Fields";
import { Modal } from "@/components/ui/Modal";
import { api } from "@/lib/api";
import { errorText } from "@/lib/errorText";
import { pickLocalized, type MsgKey } from "@/lib/i18n";
import { useApp, useQuery } from "@/lib/store";
import type { Hotel, Promotion } from "@/lib/types";
import { useDataTable } from "@/lib/useDataTable";

const TWO_WEEKS = 14 * 24 * 60 * 60 * 1000;

function toDatetimeLocal(value?: string, extraMs = 0) {
  const date = value ? new Date(value) : new Date();
  if (Number.isNaN(date.getTime())) return "";
  const shifted = new Date(date.getTime() + extraMs);
  const local = new Date(shifted.getTime() - shifted.getTimezoneOffset() * 60_000);
  return local.toISOString().slice(0, 16);
}

/** Browser parses datetime-local as local wall time; send real UTC ISO to the API. */
function fromDatetimeLocal(value: FormDataEntryValue | null) {
  const raw = String(value || "").trim();
  if (!raw) return "";
  const date = new Date(raw);
  return Number.isNaN(date.getTime()) ? raw : date.toISOString();
}

function formatWhen(value: string) {
  if (!value) return "—";
  const date = new Date(value);
  if (Number.isNaN(date.getTime())) return "—";
  return date.toLocaleString();
}

function isLive(promo: Promotion) {
  const now = Date.now();
  return promo.active && new Date(promo.startsAt).getTime() <= now && new Date(promo.endsAt).getTime() >= now;
}

function typeLabelKey(type: Promotion["type"]): MsgKey {
  if (type === "event") return "promo.typeEvent";
  if (type === "menu") return "promo.typeMenu";
  return "promo.typeRestaurant";
}

function paymentLabel(promo: Promotion, t: (k: MsgKey, vars?: Record<string, string | number>) => string) {
  if (promo.paymentStatus === "pending") return t("promo.payPending");
  if (promo.paymentStatus === "failed") return t("promo.payFailed");
  if (promo.paymentStatus === "paid") return t("promo.amountPaid", { amount: String(promo.paidAmount || 0) });
  return t("promo.payFree");
}

function statusLabel(promo: Promotion, t: (k: MsgKey) => string) {
  const now = Date.now();
  if (promo.paymentStatus === "pending") return t("promo.payPending");
  if (promo.paymentStatus === "failed") return t("promo.payFailed");
  if (promo.active && new Date(promo.endsAt).getTime() < now) return t("promo.expired");
  if (isLive(promo)) return t("promo.live");
  if (promo.active) return t("promo.scheduled");
  return t("promo.off");
}

type PromoType = Promotion["type"];

export default function AdminPromosPage() {
  const { locale, t } = useApp();
  const { data: promos, reload } = useQuery<Promotion[]>("/api/promotions?all=1");
  const { data: hotels } = useQuery<Hotel[]>("/api/hotels");
  const [image, setImage] = useState("");
  const [promoType, setPromoType] = useState<PromoType>("restaurant");
  const [error, setError] = useState<string | null>(null);
  const [showAdd, setShowAdd] = useState(false);
  const [editingId, setEditingId] = useState<string | null>(null);
  const [editImage, setEditImage] = useState("");
  const [editType, setEditType] = useState<PromoType>("restaurant");
  const [rowError, setRowError] = useState<string | null>(null);

  const filters: DataFilter[] = useMemo(
    () => [
      {
        id: "hotel",
        label: t("list.hotel"),
        options: (hotels ?? []).map((hotel) => ({
          value: hotel.id,
          label: pickLocalized(locale, hotel.name, hotel.nameAm, hotel.nameOm),
        })),
      },
      {
        id: "type",
        label: t("promo.type"),
        options: [
          { value: "restaurant", label: t("promo.typeRestaurant") },
          { value: "menu", label: t("promo.typeMenu") },
          { value: "event", label: t("promo.typeEvent") },
        ],
      },
      {
        id: "payment",
        label: t("promo.payment"),
        options: [
          { value: "free", label: t("promo.payFree") },
          { value: "pending", label: t("promo.payPending") },
          { value: "paid", label: t("promo.live") },
          { value: "failed", label: t("promo.payFailed") },
        ],
      },
      {
        id: "status",
        label: t("list.status"),
        options: [
          { value: "live", label: t("promo.live") },
          { value: "scheduled", label: t("promo.scheduled") },
          { value: "expired", label: t("promo.expired") },
          { value: "off", label: t("promo.off") },
        ],
      },
    ],
    [hotels, locale, t],
  );

  const table = useDataTable<Promotion>({
    rows: promos ?? [],
    defaultSort: { id: "starts", dir: "desc" },
    searchFn: (promo, q) =>
      [
        promo.title,
        promo.titleAm,
        promo.titleOm,
        promo.hotelName,
        promo.body,
        promo.eventLink,
        promo.type,
        promo.paymentStatus,
      ]
        .join(" ")
        .toLowerCase()
        .includes(q),
    filterFn: (promo, active) => {
      if (active.hotel && promo.hotelId !== active.hotel) return false;
      if (active.type && promo.type !== active.type) return false;
      if (active.payment && (promo.paymentStatus || "free") !== active.payment) return false;
      if (active.status === "live" && !isLive(promo)) return false;
      if (active.status === "scheduled") {
        const now = Date.now();
        if (!(promo.active && new Date(promo.startsAt).getTime() > now)) return false;
      }
      if (active.status === "expired") {
        if (!(promo.active && new Date(promo.endsAt).getTime() < Date.now())) return false;
      }
      if (active.status === "off" && (promo.active || isLive(promo))) return false;
      return true;
    },
    getSortValue: (promo, id) => {
      if (id === "title") return pickLocalized(locale, promo.title, promo.titleAm, promo.titleOm);
      if (id === "hotel") return pickLocalized(locale, promo.hotelName ?? "", promo.hotelNameAm, promo.hotelNameOm);
      if (id === "type") return promo.type;
      if (id === "payment") return promo.paymentStatus || "free";
      if (id === "starts") return new Date(promo.startsAt).getTime();
      if (id === "ends") return new Date(promo.endsAt).getTime();
      return Number(promo.active);
    },
  });

  const columns: DataColumn<Promotion>[] = [
    {
      id: "title",
      header: t("hotel.promoTitle"),
      sortable: true,
      cell: (promo) => (
        <div className="flex items-center gap-3">
          {promo.image ? (
            <img src={promo.image} alt="" className="size-10 rounded-md object-cover" />
          ) : (
            <div className="size-10 rounded-md bg-header" />
          )}
          <span className="font-semibold">{pickLocalized(locale, promo.title, promo.titleAm, promo.titleOm)}</span>
        </div>
      ),
    },
    {
      id: "type",
      header: t("promo.type"),
      sortable: true,
      cell: (promo) => t(typeLabelKey(promo.type)),
    },
    {
      id: "hotel",
      header: t("list.hotel"),
      sortable: true,
      cell: (promo) => (
        <div>
          <p>
            {pickLocalized(locale, promo.hotelName ?? "", promo.hotelNameAm, promo.hotelNameOm) ||
              (promo.type === "event" ? t("promo.typeEvent") : "—")}
          </p>
          {promo.menuItemName ? <p className="text-xs text-muted">{promo.menuItemName}</p> : null}
          {promo.eventLink ? (
            <p className="truncate text-xs text-muted" title={promo.eventLink}>
              {promo.eventLink}
            </p>
          ) : null}
        </div>
      ),
    },
    { id: "starts", header: t("promo.starts"), sortable: true, cell: (promo) => formatWhen(promo.startsAt) },
    { id: "ends", header: t("promo.ends"), sortable: true, cell: (promo) => formatWhen(promo.endsAt) },
    {
      id: "payment",
      header: t("promo.payment"),
      sortable: true,
      cell: (promo) => (
        <div>
          <p>{paymentLabel(promo, t)}</p>
          {promo.creatorRole === "hotel_owner" ? (
            <p className="text-xs text-muted">{promo.creatorRole}</p>
          ) : null}
        </div>
      ),
    },
    {
      id: "status",
      header: t("list.status"),
      sortable: true,
      cell: (promo) => statusLabel(promo, t),
    },
  ];

  return (
    <>
      <div className="-mx-4 -mt-4 mb-4 lg:-mx-6">
        <AppHeader title={t("nav.promos")} />
      </div>

      <DataTableToolbar
        query={table.query}
        onQuery={table.setSearch}
        filters={filters}
        filterValues={table.filters}
        onFilter={table.setFilter}
        addLabel={t("list.addPromo")}
        addOpen={showAdd}
        onAddToggle={() => {
          setError(null);
          setPromoType("restaurant");
          setShowAdd((value) => !value);
        }}
      />

      <Modal open={showAdd} title={t("hotel.promoAdd")} wide onClose={() => setShowAdd(false)}>
        <form
          className="grid gap-3 md:grid-cols-2"
          onSubmit={async (event) => {
            event.preventDefault();
            const formEl = event.currentTarget;
            const form = new FormData(formEl);
            setError(null);
            try {
              await api("/api/promotions", {
                method: "POST",
                body: JSON.stringify({
                  type: promoType,
                  hotelId:
                    promoType === "event"
                      ? String(form.get("hotelId") || "") || null
                      : String(form.get("hotelId")),
                  menuItemId:
                    promoType === "menu" || promoType === "restaurant"
                      ? String(form.get("menuItemId") || "") || null
                      : null,
                  title: String(form.get("title")),
                  titleAm: String(form.get("titleAm")),
                  titleOm: String(form.get("titleOm")),
                  body: String(form.get("body")),
                  bodyAm: String(form.get("bodyAm")),
                  bodyOm: String(form.get("bodyOm")),
                  image,
                  startsAt: fromDatetimeLocal(form.get("startsAt")),
                  endsAt: fromDatetimeLocal(form.get("endsAt")),
                  active: form.get("active") === "on",
                  eventLink: promoType === "event" ? String(form.get("eventLink") || "") : "",
                  linkLabel: promoType === "event" ? String(form.get("linkLabel") || "") : "",
                }),
              });
              setImage("");
              formEl.reset();
              setShowAdd(false);
              await reload();
            } catch (err) {
              setError(errorText(err, t));
            }
          }}
        >
          <SelectField
            label={t("promo.type")}
            value={promoType}
            onChange={(event) => setPromoType(event.target.value as PromoType)}
          >
            <option value="restaurant">{t("promo.typeRestaurant")}</option>
            <option value="menu">{t("promo.typeMenu")}</option>
            <option value="event">{t("promo.typeEvent")}</option>
          </SelectField>
          {promoType === "event" ? (
            <>
              <Field name="eventLink" type="url" label={t("promo.eventLink")} required placeholder="https://" />
              <Field name="linkLabel" label={t("promo.linkLabel")} placeholder="View Event" />
              <SelectField name="hotelId" label={`${t("promo.hotel")} (optional)`}>
                <option value="">{t("promo.typeEvent")}</option>
                {(hotels ?? []).map((hotel) => (
                  <option key={hotel.id} value={hotel.id}>
                    {pickLocalized(locale, hotel.name, hotel.nameAm, hotel.nameOm)}
                  </option>
                ))}
              </SelectField>
            </>
          ) : (
            <PromoMenuFields hotels={hotels ?? []} />
          )}
          <Field name="title" label={t("hotel.promoTitle")} required />
          <Field name="titleAm" label="Amharic title" />
          <Field name="titleOm" label="Afaan Oromoo title" />
          <Field name="startsAt" type="datetime-local" label={t("promo.starts")} defaultValue={toDatetimeLocal(undefined, -60_000)} required />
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
      </Modal>

      {rowError ? <p className="mb-3 text-sm text-badge">{rowError}</p> : null}

      <DataTable
        columns={columns}
        rows={table.pageRows}
        rowKey={(promo) => promo.id}
        sort={table.sort}
        onSort={table.toggleSort}
        emptyTitle={t("nav.promos")}
        emptyBody={t("list.emptyBody")}
        expandedId={editingId}
        actions={(promo) => (
          <div className="flex flex-wrap justify-end gap-2">
            {promo.paymentStatus === "pending" || promo.paymentStatus === "failed" ? (
              <Button
                type="button"
                size="sm"
                variant="secondary"
                onClick={async () => {
                  setRowError(null);
                  try {
                    await api(`/api/promotions/${promo.id}`, {
                      method: "PATCH",
                      body: JSON.stringify({ approve: true }),
                    });
                    await reload();
                  } catch (err) {
                    setRowError(errorText(err, t));
                  }
                }}
              >
                {t("promo.approve")}
              </Button>
            ) : null}
            <Button
              type="button"
              size="sm"
              variant="secondary"
              onClick={() => {
                if (editingId === promo.id) setEditingId(null);
                else {
                  setEditingId(promo.id);
                  setEditImage(promo.image || "");
                  setEditType(promo.type || "restaurant");
                  setRowError(null);
                }
              }}
            >
              {editingId === promo.id ? t("hotel.closeForm") : t("hotel.edit")}
            </Button>
            <Button
              type="button"
              size="sm"
              variant="danger"
              onClick={async () => {
                await api(`/api/promotions/${promo.id}`, { method: "DELETE" });
                if (editingId === promo.id) setEditingId(null);
                await reload();
              }}
            >
              {t("hotel.promoRemove")}
            </Button>
          </div>
        )}
        expandedRow={(promo) => (
          <form
            className="grid max-w-4xl gap-3 md:grid-cols-2"
            onSubmit={async (event) => {
              event.preventDefault();
              const form = new FormData(event.currentTarget);
              setRowError(null);
              try {
                await api(`/api/promotions/${promo.id}`, {
                  method: "PATCH",
                  body: JSON.stringify({
                    type: editType,
                    hotelId:
                      editType === "event"
                        ? String(form.get("hotelId") || "") || null
                        : String(form.get("hotelId")),
                    menuItemId:
                      editType === "menu" || editType === "restaurant"
                        ? String(form.get("menuItemId") || "") || null
                        : null,
                    title: String(form.get("title")),
                    titleAm: String(form.get("titleAm")),
                    titleOm: String(form.get("titleOm")),
                    body: String(form.get("body")),
                    bodyAm: String(form.get("bodyAm")),
                    bodyOm: String(form.get("bodyOm")),
                    image: editImage,
                    startsAt: fromDatetimeLocal(form.get("startsAt")),
                    endsAt: fromDatetimeLocal(form.get("endsAt")),
                    active: form.get("active") === "on",
                    eventLink: editType === "event" ? String(form.get("eventLink") || "") : "",
                    linkLabel: editType === "event" ? String(form.get("linkLabel") || "") : "",
                  }),
                });
                setEditingId(null);
                await reload();
              } catch (err) {
                setRowError(errorText(err, t));
              }
            }}
          >
            <SelectField
              label={t("promo.type")}
              value={editType}
              onChange={(event) => setEditType(event.target.value as PromoType)}
            >
              <option value="restaurant">{t("promo.typeRestaurant")}</option>
              <option value="menu">{t("promo.typeMenu")}</option>
              <option value="event">{t("promo.typeEvent")}</option>
            </SelectField>
            {editType === "event" ? (
              <>
                <Field
                  name="eventLink"
                  type="url"
                  label={t("promo.eventLink")}
                  defaultValue={promo.eventLink || ""}
                  required
                />
                <Field
                  name="linkLabel"
                  label={t("promo.linkLabel")}
                  defaultValue={promo.linkLabel || ""}
                />
                <SelectField name="hotelId" label={`${t("promo.hotel")} (optional)`} defaultValue={promo.hotelId || ""}>
                  <option value="">{t("promo.typeEvent")}</option>
                  {(hotels ?? []).map((hotel) => (
                    <option key={hotel.id} value={hotel.id}>
                      {pickLocalized(locale, hotel.name, hotel.nameAm, hotel.nameOm)}
                    </option>
                  ))}
                </SelectField>
              </>
            ) : (
              <PromoMenuFields
                key={`${promo.id}:${promo.hotelId}:${promo.menuItemId || ""}`}
                hotels={hotels ?? []}
                defaultHotelId={promo.hotelId}
                defaultMenuItemId={promo.menuItemId || ""}
              />
            )}
            <Field name="title" label={t("hotel.promoTitle")} defaultValue={promo.title} required />
            <Field name="titleAm" label="Amharic title" defaultValue={promo.titleAm} />
            <Field name="titleOm" label="Afaan Oromoo title" defaultValue={promo.titleOm} />
            <Field name="startsAt" type="datetime-local" label={t("promo.starts")} defaultValue={toDatetimeLocal(promo.startsAt)} required />
            <Field name="endsAt" type="datetime-local" label={t("promo.ends")} defaultValue={toDatetimeLocal(promo.endsAt)} required />
            <TextAreaField name="body" label={t("hotel.promoBody")} defaultValue={promo.body} />
            <TextAreaField name="bodyAm" label="Amharic details" defaultValue={promo.bodyAm} />
            <TextAreaField name="bodyOm" label="Afaan Oromoo details" defaultValue={promo.bodyOm} />
            <div className="md:col-span-2">
              <ImageField label={t("hotel.promoImage")} value={editImage} onChange={setEditImage} />
            </div>
            <label className="flex items-center gap-2 text-sm font-medium">
              <input type="checkbox" name="active" defaultChecked={promo.active} className="size-4 accent-primary" />
              {t("promo.active")}
            </label>
            <Button className="md:col-span-2">{t("hotel.saveChanges")}</Button>
          </form>
        )}
        footer={
          <DataPagination
            page={table.page}
            pageCount={table.pageCount}
            total={table.total}
            start={table.start}
            end={table.end}
            onPage={table.setPage}
            pageSize={table.pageSize}
            onPageSize={table.setPageSize}
          />
        }
      />
    </>
  );
}

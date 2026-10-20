"use client";

import { useState } from "react";
import { AppHeader } from "@/components/layout/AppShell";
import { AccessGate } from "@/components/hotel/AccessGate";
import { Button } from "@/components/ui/Button";
import { Card, EmptyState } from "@/components/ui/Primitives";
import { Field, ImageField, SelectField, TextAreaField } from "@/components/ui/Fields";
import { api } from "@/lib/api";
import { errorText } from "@/lib/errorText";
import { formatMoney } from "@/lib/format";
import { pickLocalized } from "@/lib/i18n";
import { hasPerm } from "@/lib/permissions";
import { useApp, useQuery } from "@/lib/store";
import type { MenuItem } from "@/lib/types";

export default function HotelMenuPage() {
  const { user, locale, t } = useApp();
  const { data: items, reload } = useQuery<MenuItem[]>("/api/menu");
  const [open, setOpen] = useState(false);
  const [editing, setEditing] = useState<MenuItem | null>(null);
  const [image, setImage] = useState("");
  const [error, setError] = useState<string | null>(null);
  const canCreate = Boolean(user && hasPerm(user, "menu", "create"));
  const canUpdate = Boolean(user && hasPerm(user, "menu", "update"));
  const canDelete = Boolean(user && hasPerm(user, "menu", "delete"));
  const formOpen = open || Boolean(editing);

  function closeForm() {
    setOpen(false);
    setEditing(null);
    setImage("");
    setError(null);
  }

  return (
    <AccessGate module="menu">
      <div className="-mx-4 -mt-4 mb-4 lg:-mx-6">
        <AppHeader title={t("hotel.menu")} />
      </div>
      {canCreate ? (
        <Button
          className="mb-4"
          type="button"
          onClick={() => {
            if (formOpen) closeForm();
            else {
              setEditing(null);
              setImage("");
              setOpen(true);
            }
          }}
        >
          {formOpen && !editing ? t("hotel.closeForm") : t("hotel.addDish")}
        </Button>
      ) : null}
      {formOpen && (editing ? canUpdate : canCreate) ? (
        <Card className="mb-6">
          <form
            key={editing?.id ?? "new"}
            className="grid gap-3 md:grid-cols-2"
            onSubmit={async (event) => {
              event.preventDefault();
              const formEl = event.currentTarget;
              const form = new FormData(formEl);
              setError(null);
              const payload = {
                name: String(form.get("name")),
                nameAm: String(form.get("nameAm")),
                nameOm: String(form.get("nameOm")),
                price: Number(form.get("price")),
                category: String(form.get("category")),
                description: String(form.get("description")),
                descriptionAm: String(form.get("descriptionAm")),
                descriptionOm: String(form.get("descriptionOm")),
                image,
              };
              try {
                if (editing) {
                  await api(`/api/menu/${editing.id}`, { method: "PATCH", body: JSON.stringify(payload) });
                } else {
                  await api("/api/menu", { method: "POST", body: JSON.stringify(payload) });
                }
                closeForm();
                await reload();
              } catch (err) {
                setError(errorText(err, t));
              }
            }}
          >
            <Field name="name" label={t("hotel.nameEn")} defaultValue={editing?.name} required />
            <Field name="nameAm" label={t("hotel.nameAm")} defaultValue={editing?.nameAm} />
            <Field name="nameOm" label={t("hotel.nameOm")} defaultValue={editing?.nameOm} />
            <Field name="price" type="number" step="0.01" min="0" label={t("hotel.price")} defaultValue={editing?.price} required />
            <SelectField name="category" label={t("hotel.category")} defaultValue={editing?.category ?? "Regular"}>
              <option>Regular</option>
              <option>Fasting</option>
              <option>Beverages</option>
            </SelectField>
            <div className="md:col-span-2">
              <TextAreaField name="description" label={t("hotel.descEn")} defaultValue={editing?.description} />
            </div>
            <TextAreaField name="descriptionAm" label={t("hotel.descAm")} defaultValue={editing?.descriptionAm} />
            <TextAreaField name="descriptionOm" label={t("hotel.descOm")} defaultValue={editing?.descriptionOm} />
            <div className="md:col-span-2">
              <ImageField label={t("hotel.photo")} value={image || editing?.image || ""} onChange={setImage} />
            </div>
            {error ? <p className="text-sm text-badge md:col-span-2">{error}</p> : null}
            <Button className="md:col-span-2">{editing ? t("hotel.saveChanges") : t("hotel.saveDish")}</Button>
          </form>
        </Card>
      ) : null}
      {!items?.length ? (
        <EmptyState title={t("hotel.emptyMenu")} body={t("hotel.emptyMenuBody")} />
      ) : (
        <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
          {items.map((item) => (
            <Card key={item.id} padded={false} className="min-w-0">
              {item.image ? (
                <img src={item.image} alt={item.name} className="aspect-[16/10] w-full object-cover" />
              ) : (
                <div className="grid aspect-[16/10] place-items-center bg-surface-muted text-sm text-muted">No photo</div>
              )}
              <div className="min-w-0 p-4">
                <p className="font-semibold">{pickLocalized(locale, item.name, item.nameAm, item.nameOm)}</p>
                <p className="text-sm text-muted">{item.category}</p>
                <p className="mt-2 font-bold text-primary">{formatMoney(item.price)}</p>
                <div className="mt-3 flex gap-2">
                  {canUpdate ? (
                    <Button
                      className="flex-1"
                      variant="secondary"
                      size="sm"
                      type="button"
                      onClick={() => {
                        setOpen(false);
                        setEditing(item);
                        setImage(item.image || "");
                        setError(null);
                      }}
                    >
                      {t("hotel.edit")}
                    </Button>
                  ) : null}
                  {canDelete ? (
                    <Button
                      className="flex-1"
                      variant="secondary"
                      size="sm"
                      type="button"
                      onClick={async () => {
                        await api(`/api/menu/${item.id}`, { method: "DELETE" });
                        if (editing?.id === item.id) closeForm();
                        await reload();
                      }}
                    >
                      {t("hotel.delete")}
                    </Button>
                  ) : null}
                </div>
              </div>
            </Card>
          ))}
        </div>
      )}
    </AccessGate>
  );
}

"use client";

import { AppHeader } from "@/components/layout/AppShell";
import { AccessGate } from "@/components/hotel/AccessGate";
import { TableQr } from "@/components/hotel/TableQr";
import { Button } from "@/components/ui/Button";
import { Card, EmptyState } from "@/components/ui/Primitives";
import { Field } from "@/components/ui/Fields";
import { Modal } from "@/components/ui/Modal";
import { api } from "@/lib/api";
import { errorText } from "@/lib/errorText";
import { pickLocalized } from "@/lib/i18n";
import { hasPerm } from "@/lib/permissions";
import { useApp, useQuery } from "@/lib/store";
import type { DiningTable, Hotel } from "@/lib/types";
import { useEffect, useState } from "react";

type HotelStats = { hotel: Hotel | null };

export default function HotelTablesPage() {
  const { user, locale, t } = useApp();
  const { data: stats } = useQuery<HotelStats>("/api/stats");
  const allowed = Boolean(user && hasPerm(user, "tables", "read"));
  const { data: tables, reload } = useQuery<DiningTable[]>(allowed ? "/api/tables" : null);
  const hotel = stats?.hotel;
  const canCreate = Boolean(user && hasPerm(user, "tables", "create"));
  const canUpdate = Boolean(user && hasPerm(user, "tables", "update"));
  const canDelete = Boolean(user && hasPerm(user, "tables", "delete"));
  const [created, setCreated] = useState<DiningTable | null>(null);
  const [createError, setCreateError] = useState<string | null>(null);

  return (
    <AccessGate module="tables">
      <div className="-mx-4 -mt-4 mb-4 lg:-mx-6">
        <AppHeader title={t("hotel.tables")} />
      </div>
      <Modal
        open={Boolean(created)}
        title={created ? created.label : t("table.qrReady")}
        onClose={() => setCreated(null)}
      >
        {created ? (
          <div>
            <p className="text-sm text-muted">{t("table.qrReadyBody")}</p>
            <TableQr table={created} venue={hotel} />
          </div>
        ) : null}
      </Modal>
      {canCreate ? (
        <Card className="mb-4">
          <h2 className="font-bold">{t("table.add")}</h2>
          <form
            className="mt-3 grid gap-3 md:grid-cols-[1fr_auto]"
            onSubmit={async (event) => {
              event.preventDefault();
              const formEl = event.currentTarget;
              const form = new FormData(formEl);
              setCreateError(null);
              try {
                const table = await api<DiningTable>("/api/tables", {
                  method: "POST",
                  body: JSON.stringify({ label: String(form.get("label")) }),
                });
                formEl.reset();
                setCreated(table);
                await reload();
              } catch (err) {
                setCreateError(errorText(err, t));
              }
            }}
          >
            <Field name="label" label={t("table.label")} required />
            <Button className="self-end">{t("table.add")}</Button>
            {createError ? <p className="text-sm text-badge md:col-span-2">{createError}</p> : null}
          </form>
        </Card>
      ) : null}
      {!tables?.length ? (
        <EmptyState title={t("hotel.tables")} body={t("qr.body")} />
      ) : (
        <div className="grid gap-3 md:grid-cols-2">
          {tables.map((table) => (
            <TableCard
              key={table.id}
              table={table}
              venue={hotel}
              venueTitle={
                hotel
                  ? pickLocalized(locale, hotel.name, hotel.nameAm, hotel.nameOm)
                  : undefined
              }
              canUpdate={canUpdate}
              canDelete={canDelete}
              onChanged={reload}
            />
          ))}
        </div>
      )}
    </AccessGate>
  );
}

function TableCard({
  table,
  venue,
  venueTitle,
  canUpdate,
  canDelete,
  onChanged,
}: {
  table: DiningTable;
  venue?: Hotel | null;
  venueTitle?: string;
  canUpdate: boolean;
  canDelete: boolean;
  onChanged: () => Promise<unknown>;
}) {
  const { t } = useApp();
  const [editing, setEditing] = useState(false);
  const [label, setLabel] = useState(table.label);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    setLabel(table.label);
  }, [table.label]);

  return (
    <Card>
      <div>
        {venueTitle ? <p className="text-xs font-semibold uppercase tracking-wide text-muted">{venueTitle}</p> : null}
        <p className="font-bold">{table.label}</p>
      </div>
      <TableQr table={table} venue={venue} />
      <div className="mt-3 flex flex-wrap gap-2">
        {canUpdate ? (
          <Button type="button" size="sm" variant="secondary" onClick={() => setEditing((value) => !value)}>
            {editing ? t("hotel.closeForm") : t("hotel.edit")}
          </Button>
        ) : null}
        {canDelete ? (
          <Button
            type="button"
            size="sm"
            variant="secondary"
            onClick={async () => {
              await api(`/api/tables/${table.id}`, { method: "DELETE" });
              await onChanged();
            }}
          >
            {t("hotel.delete")}
          </Button>
        ) : null}
      </div>
      {editing && canUpdate ? (
        <form
          className="mt-3 grid gap-3"
          onSubmit={async (event) => {
            event.preventDefault();
            setError(null);
            try {
              await api(`/api/tables/${table.id}`, {
                method: "PATCH",
                body: JSON.stringify({ label }),
              });
              setEditing(false);
              await onChanged();
            } catch (err) {
              setError(errorText(err, t));
            }
          }}
        >
          <Field name="label" label={t("table.label")} value={label} onChange={(event) => setLabel(event.target.value)} required />
          {error ? <p className="text-sm text-badge">{error}</p> : null}
          <Button>{t("hotel.saveChanges")}</Button>
        </form>
      ) : null}
    </Card>
  );
}

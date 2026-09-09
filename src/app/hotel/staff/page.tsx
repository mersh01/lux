"use client";

import { useEffect, useMemo, useState } from "react";
import { AppHeader } from "@/components/layout/AppShell";
import { AccessGate } from "@/components/hotel/AccessGate";
import { PermMatrix } from "@/components/hotel/PermMatrix";
import { Button } from "@/components/ui/Button";
import { Card, EmptyState } from "@/components/ui/Primitives";
import { Field, SelectField } from "@/components/ui/Fields";
import { api } from "@/lib/api";
import { errorText } from "@/lib/errorText";
import { defaultsForJob, hasPerm, parsePerms, stringifyPerms, type StaffPerms } from "@/lib/permissions";
import { isStaffRole, type StaffRole } from "@/lib/staffRole";
import { useApp, useQuery } from "@/lib/store";
import type { User } from "@/lib/types";

export default function HotelStaffPage() {
  const { user, t } = useApp();
  const allowed = Boolean(user && hasPerm(user, "staff", "read"));
  const { data: staff, reload } = useQuery<User[]>(allowed ? "/api/users" : null);
  const canCreate = Boolean(user && hasPerm(user, "staff", "create"));
  const canUpdate = Boolean(user && hasPerm(user, "staff", "update"));
  const canDelete = Boolean(user && hasPerm(user, "staff", "delete"));
  const team = (staff ?? []).filter((person) => person.role === "hotel_staff" || person.staffRole === "rider");
  const owners = (staff ?? []).filter((person) => person.role === "hotel_owner");

  return (
    <AccessGate module="staff">
      <div className="-mx-4 -mt-4 mb-4 lg:-mx-6">
        <AppHeader title={t("hotel.staff")} />
      </div>
      {canCreate ? <CreateStaffForm onCreated={reload} /> : null}
      {!team.length && !owners.length ? (
        <EmptyState title={t("staff.empty")} body={t("staff.emptyBody")} />
      ) : (
        <div className="grid gap-3">
          {owners.map((person) => (
            <Card key={person.id}>
              <p className="font-bold">{person.name}</p>
              <p className="mt-2 inline-flex rounded-md border border-line bg-primary-soft px-2 py-0.5 text-[11px] font-semibold uppercase tracking-wide">
                {t("staff.owner")}
              </p>
              <p className="mt-2 text-sm">{person.email}</p>
              <p className="text-sm text-muted">{person.phone}</p>
            </Card>
          ))}
          {team.map((person) => (
            <StaffCard
              key={person.id}
              person={person}
              canUpdate={canUpdate}
              canDelete={canDelete}
              onSaved={reload}
            />
          ))}
        </div>
      )}
    </AccessGate>
  );
}

function CreateStaffForm({ onCreated }: { onCreated: () => Promise<unknown> }) {
  const { t } = useApp();
  const [job, setJob] = useState<StaffRole>("general");
  const [perms, setPerms] = useState<StaffPerms>(() => defaultsForJob("general"));
  const [error, setError] = useState<string | null>(null);

  return (
    <Card className="mb-4">
      <h2 className="font-bold">{t("staff.create")}</h2>
      <p className="mt-1 text-sm text-muted">{t("perm.hint")}</p>
      <form
        className="mt-3 grid gap-3 md:grid-cols-2"
        onSubmit={async (event) => {
          event.preventDefault();
          const formEl = event.currentTarget;
          const form = new FormData(formEl);
          setError(null);
          try {
            await api("/api/users", {
              method: "POST",
              body: JSON.stringify({
                name: String(form.get("name")),
                email: String(form.get("email")),
                password: String(form.get("password")),
                phone: String(form.get("phone")),
                role: "hotel_staff",
                staffRole: job,
                permissions: perms,
              }),
            });
            formEl.reset();
            setJob("general");
            setPerms(defaultsForJob("general"));
            await onCreated();
          } catch (err) {
            setError(errorText(err, t));
          }
        }}
      >
        <Field name="name" label={t("auth.fullName")} required />
        <Field name="email" type="email" label="Email" required />
        <Field name="phone" label="Phone" />
        <Field name="password" type="password" label={t("auth.password")} minLength={8} required />
        <SelectField
          name="staffRole"
          label={t("staff.job")}
          value={job}
          onChange={(event) => {
            const next = event.target.value;
            if (!isStaffRole(next)) return;
            setJob(next);
            setPerms(defaultsForJob(next));
          }}
        >
          <option value="manager">{t("staff.manager")}</option>
          <option value="chef">{t("staff.chef")}</option>
          <option value="waiter">{t("staff.waiter")}</option>
          <option value="cashier">{t("staff.cashier")}</option>
          <option value="rider">{t("staff.rider")}</option>
          <option value="general">{t("staff.general")}</option>
        </SelectField>
        <div className="md:col-span-2">
          <PermMatrix value={perms} onChange={setPerms} />
        </div>
        {error ? <p className="text-sm text-badge md:col-span-2">{error}</p> : null}
        <Button className="md:col-span-2">{t("staff.create")}</Button>
      </form>
    </Card>
  );
}

function StaffCard({
  person,
  canUpdate,
  canDelete,
  onSaved,
}: {
  person: User;
  canUpdate: boolean;
  canDelete: boolean;
  onSaved: () => Promise<unknown>;
}) {
  const { t } = useApp();
  const initialJob = isStaffRole(person.staffRole) ? person.staffRole : "general";
  const [job, setJob] = useState<StaffRole>(initialJob);
  const [perms, setPerms] = useState<StaffPerms>(() => parsePerms(person.permissions, person.staffRole));
  const [error, setError] = useState<string | null>(null);
  const [open, setOpen] = useState(false);

  useEffect(() => {
    setJob(isStaffRole(person.staffRole) ? person.staffRole : "general");
    setPerms(parsePerms(person.permissions, person.staffRole));
  }, [person.id, person.permissions, person.staffRole]);

  const saved = useMemo(
    () => stringifyPerms(parsePerms(person.permissions, person.staffRole)),
    [person.permissions, person.staffRole],
  );
  const dirty = stringifyPerms(perms) !== saved || job !== initialJob;

  return (
    <Card>
      <p className="font-bold">{person.name}</p>
      <p className="mt-2 inline-flex rounded-md border border-line bg-primary-soft px-2 py-0.5 text-[11px] font-semibold uppercase tracking-wide">
        {t(`staff.${initialJob}` as "staff.general")}
      </p>
      <p className="mt-2 text-sm">{person.email}</p>
      <p className="text-sm text-muted">{person.phone}</p>
      {canUpdate || canDelete ? (
        <div className="mt-3 flex flex-wrap gap-2">
          {canUpdate ? (
            <Button type="button" size="sm" variant="secondary" onClick={() => setOpen((value) => !value)}>
              {open ? t("hotel.closeForm") : t("hotel.edit")}
            </Button>
          ) : null}
          {canDelete ? (
            <Button
              type="button"
              size="sm"
              variant="danger"
              onClick={async () => {
                setError(null);
                try {
                  await api(`/api/users/${person.id}`, { method: "DELETE" });
                  await onSaved();
                } catch (err) {
                  setError(errorText(err, t));
                }
              }}
            >
              {t("staff.remove")}
            </Button>
          ) : null}
        </div>
      ) : null}
      {open && canUpdate ? (
        <form
          className="mt-4 grid gap-3"
          onSubmit={async (event) => {
            event.preventDefault();
            setError(null);
            try {
              await api(`/api/users/${person.id}`, {
                method: "PATCH",
                body: JSON.stringify({
                  staffRole: job,
                  permissions: perms,
                }),
              });
              await onSaved();
            } catch (err) {
              setError(errorText(err, t));
            }
          }}
        >
          <SelectField
            name="staffRole"
            label={t("staff.job")}
            value={job}
            onChange={(event) => {
              const next = event.target.value;
              if (!isStaffRole(next)) return;
              setJob(next);
              setPerms(defaultsForJob(next));
            }}
          >
            <option value="manager">{t("staff.manager")}</option>
            <option value="chef">{t("staff.chef")}</option>
            <option value="waiter">{t("staff.waiter")}</option>
            <option value="cashier">{t("staff.cashier")}</option>
            <option value="rider">{t("staff.rider")}</option>
            <option value="general">{t("staff.general")}</option>
          </SelectField>
          <p className="text-sm text-muted">{t("perm.hint")}</p>
          <PermMatrix value={perms} onChange={setPerms} />
          {error ? <p className="text-sm text-badge">{error}</p> : null}
          <Button disabled={!dirty}>{t("staff.save")}</Button>
        </form>
      ) : error ? (
        <p className="mt-2 text-sm text-badge">{error}</p>
      ) : null}
    </Card>
  );
}

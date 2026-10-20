"use client";

import { useEffect, useMemo, useState } from "react";
import { AppHeader } from "@/components/layout/AppShell";
import { AccessGate } from "@/components/hotel/AccessGate";
import { PermMatrix } from "@/components/hotel/PermMatrix";
import { Button } from "@/components/ui/Button";
import { DataPagination, DataTable, DataTableToolbar, type DataColumn, type DataFilter } from "@/components/ui/DataTable";
import { Field, SelectField } from "@/components/ui/Fields";
import { Modal } from "@/components/ui/Modal";
import { api } from "@/lib/api";
import { errorText } from "@/lib/errorText";
import { staffModulesForFeatures, type Feature } from "@/lib/features";
import {
  clampPermsToModules,
  defaultsForJobInModules,
  hasPerm,
  parsePerms,
  stringifyPerms,
  type HotelModule,
  type StaffPerms,
} from "@/lib/permissions";
import { isStaffRole, type StaffRole } from "@/lib/staffRole";
import { useApp, useQuery } from "@/lib/store";
import type { User } from "@/lib/types";
import { useDataTable } from "@/lib/useDataTable";

const JOBS: StaffRole[] = ["manager", "chef", "waiter", "cashier", "rider", "general"];

function useStaffModules() {
  const { data } = useQuery<{ enabledFeatures: Feature[] }>("/api/hotels/features");
  return useMemo(() => {
    const features = data?.enabledFeatures ?? [];
    return staffModulesForFeatures(features) as HotelModule[];
  }, [data?.enabledFeatures]);
}

export default function HotelStaffPage() {
  const { user, t } = useApp();
  const allowed = Boolean(user && hasPerm(user, "staff", "read"));
  const { data: staff, reload } = useQuery<User[]>(allowed ? "/api/users" : null);
  const modules = useStaffModules();
  const canCreate = Boolean(user && hasPerm(user, "staff", "create"));
  const canUpdate = Boolean(user && hasPerm(user, "staff", "update"));
  const canDelete = Boolean(user && hasPerm(user, "staff", "delete"));
  const team = (staff ?? []).filter((person) => person.role === "hotel_staff" || person.staffRole === "rider");
  const owners = (staff ?? []).filter((person) => person.role === "hotel_owner");
  const rows = useMemo(() => [...owners, ...team], [owners, team]);
  const [showAdd, setShowAdd] = useState(false);
  const [editingId, setEditingId] = useState<string | null>(null);
  const [rowError, setRowError] = useState<string | null>(null);

  const filters: DataFilter[] = [
    {
      id: "job",
      label: t("staff.job"),
      options: [
        { value: "owner", label: t("staff.owner") },
        ...JOBS.map((job) => ({ value: job, label: t(`staff.${job}` as "staff.general") })),
      ],
    },
  ];

  const table = useDataTable<User>({
    rows,
    defaultSort: { id: "name", dir: "asc" },
    searchFn: (person, q) => [person.name, person.email, person.phone, person.staffRole, person.role].join(" ").toLowerCase().includes(q),
    filterFn: (person, active) => {
      if (!active.job) return true;
      if (active.job === "owner") return person.role === "hotel_owner";
      return (person.staffRole || "general") === active.job;
    },
    getSortValue: (person, id) => {
      if (id === "name") return person.name;
      if (id === "email") return person.email;
      if (id === "job") return person.role === "hotel_owner" ? "owner" : person.staffRole || "general";
      return person.phone;
    },
  });

  const columns: DataColumn<User>[] = [
    { id: "name", header: t("auth.fullName"), sortable: true, cell: (person) => <span className="font-semibold">{person.name}</span> },
    { id: "email", header: t("profile.email"), sortable: true, cell: (person) => person.email },
    { id: "phone", header: t("profile.phone"), cell: (person) => person.phone || "—" },
    {
      id: "job",
      header: t("staff.job"),
      sortable: true,
      cell: (person) => (
        <span className="inline-flex rounded-md border border-line bg-primary-soft px-2 py-0.5 text-[11px] font-semibold uppercase tracking-wide">
          {person.role === "hotel_owner"
            ? t("staff.owner")
            : t(`staff.${isStaffRole(person.staffRole) ? person.staffRole : "general"}` as "staff.general")}
        </span>
      ),
    },
  ];

  return (
    <AccessGate module="staff">
      <div className="-mx-4 -mt-4 mb-4 lg:-mx-6">
        <AppHeader title={t("hotel.staff")} />
      </div>

      <DataTableToolbar
        query={table.query}
        onQuery={table.setSearch}
        filters={filters}
        filterValues={table.filters}
        onFilter={table.setFilter}
        addLabel={canCreate ? t("list.addStaff") : undefined}
        addOpen={showAdd}
        onAddToggle={canCreate ? () => setShowAdd((value) => !value) : undefined}
      />

      {canCreate ? (
        <Modal open={showAdd} title={t("staff.create")} wide onClose={() => setShowAdd(false)}>
          <CreateStaffForm
            modules={modules}
            onCreated={async () => {
              setShowAdd(false);
              await reload();
            }}
          />
        </Modal>
      ) : null}
      {rowError ? <p className="mb-3 text-sm text-badge">{rowError}</p> : null}

      <DataTable
        columns={columns}
        rows={table.pageRows}
        rowKey={(person) => person.id}
        sort={table.sort}
        onSort={table.toggleSort}
        emptyTitle={t("staff.empty")}
        emptyBody={t("staff.emptyBody")}
        expandedId={editingId}
        actions={(person) => {
          if (person.role === "hotel_owner") return null;
          return (
            <div className="flex flex-wrap justify-end gap-2">
              {canUpdate ? (
                <Button
                  type="button"
                  size="sm"
                  variant="secondary"
                  onClick={() => setEditingId((current) => (current === person.id ? null : person.id))}
                >
                  {editingId === person.id ? t("hotel.closeForm") : t("hotel.edit")}
                </Button>
              ) : null}
              {canDelete ? (
                <Button
                  type="button"
                  size="sm"
                  variant="danger"
                  onClick={async () => {
                    setRowError(null);
                    try {
                      await api(`/api/users/${person.id}`, { method: "DELETE" });
                      if (editingId === person.id) setEditingId(null);
                      await reload();
                    } catch (err) {
                      setRowError(errorText(err, t));
                    }
                  }}
                >
                  {t("staff.remove")}
                </Button>
              ) : null}
            </div>
          );
        }}
        expandedRow={(person) =>
          person.role === "hotel_owner" || !canUpdate ? null : (
            <StaffEditForm
              person={person}
              modules={modules}
              onSaved={async () => {
                setEditingId(null);
                await reload();
              }}
              onError={setRowError}
            />
          )
        }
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
    </AccessGate>
  );
}

function CreateStaffForm({
  modules,
  onCreated,
}: {
  modules: HotelModule[];
  onCreated: () => Promise<unknown>;
}) {
  const { t } = useApp();
  const [job, setJob] = useState<StaffRole>("general");
  const [perms, setPerms] = useState<StaffPerms>(() => defaultsForJobInModules("general", modules));
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    setPerms((prev) => clampPermsToModules(prev, modules));
  }, [modules]);

  return (
    <>
      <p className="mb-3 text-sm text-muted">{t("perm.hint")}</p>
      <form
        className="grid gap-3 md:grid-cols-2"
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
                permissions: clampPermsToModules(perms, modules),
              }),
            });
            formEl.reset();
            setJob("general");
            setPerms(defaultsForJobInModules("general", modules));
            await onCreated();
          } catch (err) {
            setError(errorText(err, t));
          }
        }}
      >
        <Field name="name" label={t("auth.fullName")} required />
        <Field name="email" type="email" label={t("profile.email")} required />
        <Field name="phone" label={t("profile.phone")} />
        <Field name="password" type="password" label={t("auth.password")} minLength={8} required />
        <SelectField
          name="staffRole"
          label={t("staff.job")}
          value={job}
          onChange={(event) => {
            const next = event.target.value;
            if (!isStaffRole(next)) return;
            setJob(next);
            setPerms(defaultsForJobInModules(next, modules));
          }}
        >
          {JOBS.map((jobOption) => (
            <option key={jobOption} value={jobOption}>
              {t(`staff.${jobOption}` as "staff.general")}
            </option>
          ))}
        </SelectField>
        <div className="md:col-span-2">
          <PermMatrix value={perms} onChange={setPerms} modules={modules} />
        </div>
        {error ? <p className="text-sm text-badge md:col-span-2">{error}</p> : null}
        <Button className="md:col-span-2">{t("staff.create")}</Button>
      </form>
    </>
  );
}

function StaffEditForm({
  person,
  modules,
  onSaved,
  onError,
}: {
  person: User;
  modules: HotelModule[];
  onSaved: () => Promise<unknown>;
  onError: (message: string | null) => void;
}) {
  const { t } = useApp();
  const initialJob = isStaffRole(person.staffRole) ? person.staffRole : "general";
  const [job, setJob] = useState<StaffRole>(initialJob);
  const [perms, setPerms] = useState<StaffPerms>(() =>
    clampPermsToModules(parsePerms(person.permissions, person.staffRole), modules),
  );

  useEffect(() => {
    setJob(isStaffRole(person.staffRole) ? person.staffRole : "general");
    setPerms(clampPermsToModules(parsePerms(person.permissions, person.staffRole), modules));
  }, [person.id, person.permissions, person.staffRole, modules]);

  const saved = useMemo(
    () => stringifyPerms(clampPermsToModules(parsePerms(person.permissions, person.staffRole), modules)),
    [person.permissions, person.staffRole, modules],
  );
  const dirty = stringifyPerms(perms) !== saved || job !== initialJob;

  return (
    <form
      className="grid max-w-3xl gap-3"
      onSubmit={async (event) => {
        event.preventDefault();
        onError(null);
        try {
          await api(`/api/users/${person.id}`, {
            method: "PATCH",
            body: JSON.stringify({
              staffRole: job,
              permissions: clampPermsToModules(perms, modules),
            }),
          });
          await onSaved();
        } catch (err) {
          onError(errorText(err, t));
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
          setPerms(defaultsForJobInModules(next, modules));
        }}
      >
        {JOBS.map((jobOption) => (
          <option key={jobOption} value={jobOption}>
            {t(`staff.${jobOption}` as "staff.general")}
          </option>
        ))}
      </SelectField>
      <p className="text-sm text-muted">{t("perm.hint")}</p>
      <PermMatrix value={perms} onChange={setPerms} modules={modules} />
      <Button disabled={!dirty}>{t("staff.save")}</Button>
    </form>
  );
}

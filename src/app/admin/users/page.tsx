"use client";

import { useMemo, useState } from "react";
import { AppHeader } from "@/components/layout/AppShell";
import { Button } from "@/components/ui/Button";
import { DataPagination, DataTable, DataTableToolbar, type DataColumn, type DataFilter } from "@/components/ui/DataTable";
import { Field, SelectField } from "@/components/ui/Fields";
import { Modal } from "@/components/ui/Modal";
import { api } from "@/lib/api";
import { errorText } from "@/lib/errorText";
import type { MsgKey } from "@/lib/i18n";
import { useApp, useQuery } from "@/lib/store";
import type { Hotel, Role, User } from "@/lib/types";
import { useDataTable } from "@/lib/useDataTable";

/** Platform accounts only — restaurant staff are created by hotel owners. */
const ADMIN_CREATE_ROLES: Role[] = ["admin", "hotel_owner", "delivery", "operator", "customer"];
const FILTER_ROLES: Role[] = ["admin", "hotel_owner", "hotel_staff", "delivery", "customer", "operator"];

export default function AdminUsersPage() {
  const { t } = useApp();
  const { data: users, reload } = useQuery<User[]>("/api/users");
  const { data: hotels } = useQuery<Hotel[]>("/api/hotels");
  const [error, setError] = useState<string | null>(null);
  const [showAdd, setShowAdd] = useState(false);
  const [newRole, setNewRole] = useState<Role>("admin");
  const [editingId, setEditingId] = useState<string | null>(null);
  const [rowError, setRowError] = useState<string | null>(null);

  const hotelName = useMemo(() => {
    const map = new Map((hotels ?? []).map((hotel) => [hotel.id, hotel.name]));
    return (id?: string) => (id ? map.get(id) || "—" : "—");
  }, [hotels]);

  const filters: DataFilter[] = [
    {
      id: "role",
      label: t("list.role"),
      options: FILTER_ROLES.map((role) => ({ value: role, label: t(`role.${role}` as MsgKey) })),
    },
  ];

  const table = useDataTable<User>({
    rows: users ?? [],
    defaultSort: { id: "name", dir: "asc" },
    searchFn: (person, q) =>
      [person.name, person.email, person.phone, person.role, hotelName(person.hotelId)].join(" ").toLowerCase().includes(q),
    filterFn: (person, active) => !active.role || person.role === active.role,
    getSortValue: (person, id) => {
      if (id === "name") return person.name;
      if (id === "email") return person.email;
      if (id === "role") return person.role;
      if (id === "hotel") return hotelName(person.hotelId);
      return "";
    },
  });

  const columns: DataColumn<User>[] = [
    { id: "name", header: t("auth.fullName"), sortable: true, cell: (person) => <span className="font-semibold">{person.name}</span> },
    { id: "email", header: t("profile.email"), sortable: true, cell: (person) => person.email },
    { id: "phone", header: t("profile.phone"), cell: (person) => person.phone || "—" },
    {
      id: "role",
      header: t("list.role"),
      sortable: true,
      cell: (person) => <span className="capitalize text-primary">{person.role.replaceAll("_", " ")}</span>,
    },
    { id: "hotel", header: t("list.hotel"), sortable: true, cell: (person) => hotelName(person.hotelId) },
  ];

  return (
    <>
      <div className="-mx-4 -mt-4 mb-4 lg:-mx-6">
        <AppHeader title={t("nav.users")} />
      </div>

      <DataTableToolbar
        query={table.query}
        onQuery={table.setSearch}
        filters={filters}
        filterValues={table.filters}
        onFilter={table.setFilter}
        addLabel={t("list.addUser")}
        addOpen={showAdd}
        onAddToggle={() => {
          setError(null);
          setNewRole("admin");
          setShowAdd((value) => !value);
        }}
      />

      <Modal open={showAdd} title={t("list.addUser")} wide onClose={() => setShowAdd(false)}>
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
                  role: String(form.get("role")) as Role,
                  ...(String(form.get("role")) === "hotel_owner"
                    ? { hotelId: String(form.get("hotelId") || "") }
                    : {}),
                }),
              });
              formEl.reset();
              setNewRole("admin");
              setShowAdd(false);
              await reload();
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
            name="role"
            label={t("list.role")}
            required
            defaultValue="admin"
            onChange={(event) => setNewRole(event.target.value as Role)}
          >
            {ADMIN_CREATE_ROLES.map((role) => (
              <option key={role} value={role}>
                {t(`role.${role}` as MsgKey)}
              </option>
            ))}
          </SelectField>
          {newRole === "hotel_owner" ? (
            <SelectField name="hotelId" label={t("list.hotel")} required>
              <option value="">—</option>
              {(hotels ?? []).map((hotel) => (
                <option key={hotel.id} value={hotel.id}>
                  {hotel.name}
                </option>
              ))}
            </SelectField>
          ) : null}
          {error ? <p className="text-sm text-badge md:col-span-2">{error}</p> : null}
          <Button className="md:col-span-2">{t("list.addUser")}</Button>
        </form>
      </Modal>

      {rowError ? <p className="mb-3 text-sm text-badge">{rowError}</p> : null}

      <DataTable
        columns={columns}
        rows={table.pageRows}
        rowKey={(person) => person.id}
        sort={table.sort}
        onSort={table.toggleSort}
        emptyTitle={t("nav.users")}
        emptyBody={t("list.emptyBody")}
        expandedId={editingId}
        actions={(person) => (
          <div className="flex flex-wrap justify-end gap-2">
            <Button
              type="button"
              size="sm"
              variant="secondary"
              onClick={() => {
                setRowError(null);
                setEditingId((current) => (current === person.id ? null : person.id));
              }}
            >
              {editingId === person.id ? t("hotel.closeForm") : t("hotel.edit")}
            </Button>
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
              {t("hotel.delete")}
            </Button>
          </div>
        )}
        expandedRow={(person) => (
          <form
            className="grid max-w-3xl gap-3 md:grid-cols-2"
            onSubmit={async (event) => {
              event.preventDefault();
              const form = new FormData(event.currentTarget);
              setRowError(null);
              try {
                const password = String(form.get("password") || "");
                await api(`/api/users/${person.id}`, {
                  method: "PATCH",
                  body: JSON.stringify({
                    name: String(form.get("name")),
                    phone: String(form.get("phone")),
                    role: String(form.get("role")),
                    hotelId: String(form.get("hotelId") || "") || null,
                    ...(password ? { password } : {}),
                  }),
                });
                setEditingId(null);
                await reload();
              } catch (err) {
                setRowError(errorText(err, t));
              }
            }}
          >
            <Field name="name" label={t("auth.fullName")} defaultValue={person.name} required />
            <Field name="phone" label={t("profile.phone")} defaultValue={person.phone} />
            <SelectField name="role" label={t("list.role")} defaultValue={person.role}>
              {(person.role === "hotel_staff" ? FILTER_ROLES : ADMIN_CREATE_ROLES).map((role) => (
                <option key={role} value={role}>
                  {t(`role.${role}` as MsgKey)}
                </option>
              ))}
            </SelectField>
            <SelectField name="hotelId" label={t("list.hotel")} defaultValue={person.hotelId ?? ""}>
              <option value="">—</option>
              {(hotels ?? []).map((hotel) => (
                <option key={hotel.id} value={hotel.id}>
                  {hotel.name}
                </option>
              ))}
            </SelectField>
            <div className="md:col-span-2">
              <Field
                name="password"
                type="password"
                label={t("users.resetPassword")}
                minLength={8}
                placeholder={t("users.resetPasswordHint")}
                autoComplete="new-password"
              />
            </div>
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

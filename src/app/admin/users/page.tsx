"use client";

import { useRouter } from "next/navigation";
import { useState } from "react";
import { AppHeader } from "@/components/layout/AppShell";
import { Button } from "@/components/ui/Button";
import { Card, EmptyState } from "@/components/ui/Primitives";
import { Field, SelectField } from "@/components/ui/Fields";
import { api } from "@/lib/api";
import { errorText } from "@/lib/errorText";
import { useApp, useQuery } from "@/lib/store";
import type { Hotel, Role, User } from "@/lib/types";

export default function AdminUsersPage() {
  const { logout, t } = useApp();
  const router = useRouter();
  const { data: users, reload } = useQuery<User[]>("/api/users");
  const { data: hotels } = useQuery<Hotel[]>("/api/hotels");
  const [error, setError] = useState<string | null>(null);

  return (
    <>
      <div className="-mx-4 -mt-4 mb-4 lg:-mx-6">
        <AppHeader title="Users & roles" />
      </div>
      <Card className="mb-6">
        <h2 className="font-bold">Create account</h2>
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
                  role: String(form.get("role")) as Role,
                  hotelId: String(form.get("hotelId") || "") || undefined,
                }),
              });
              formEl.reset();
              await reload();
            } catch (err) {
              setError(errorText(err, t));
            }
          }}
        >
          <Field name="name" label="Name" required />
          <Field name="email" type="email" label="Email" required />
          <Field name="phone" label="Phone" />
          <Field name="password" type="password" label="Password" minLength={8} required />
          <SelectField name="role" label="Role" required>
            <option value="hotel_owner">Hotel owner</option>
            <option value="hotel_staff">Hotel staff</option>
            <option value="delivery">Delivery worker</option>
            <option value="customer">Customer</option>
            <option value="admin">Admin</option>
          </SelectField>
          <SelectField name="hotelId" label="Assign hotel (optional)">
            <option value="">None</option>
            {(hotels ?? []).map((hotel) => (
              <option key={hotel.id} value={hotel.id}>
                {hotel.name}
              </option>
            ))}
          </SelectField>
          {error ? <p className="text-sm text-badge md:col-span-2">{error}</p> : null}
          <Button className="md:col-span-2">Create user</Button>
        </form>
      </Card>
      {!users?.length ? (
        <EmptyState title="No users" body="User rows are created from this form or self-registration." />
      ) : (
        <div className="grid gap-3 md:grid-cols-2 lg:grid-cols-3">
          {users.map((person) => (
            <AdminUserCard key={person.id} person={person} hotels={hotels ?? []} onChanged={reload} />
          ))}
        </div>
      )}
      <Button
        className="mt-6"
        variant="secondary"
        onClick={async () => {
          await logout();
          router.push("/");
        }}
      >
        Sign out
      </Button>
    </>
  );
}

function AdminUserCard({
  person,
  hotels,
  onChanged,
}: {
  person: User;
  hotels: Hotel[];
  onChanged: () => Promise<unknown>;
}) {
  const { t } = useApp();
  const [editing, setEditing] = useState(false);
  const [error, setError] = useState<string | null>(null);

  return (
    <Card>
      <p className="font-bold">{person.name}</p>
      <p className="text-sm capitalize text-primary">{person.role.replaceAll("_", " ")}</p>
      <p className="mt-2 text-sm">{person.email}</p>
      <p className="text-sm text-muted">{person.phone}</p>
      <div className="mt-3 flex flex-wrap gap-2">
        <Button type="button" size="sm" variant="secondary" onClick={() => setEditing((value) => !value)}>
          {editing ? t("hotel.closeForm") : t("hotel.edit")}
        </Button>
        <Button
          type="button"
          size="sm"
          variant="danger"
          onClick={async () => {
            setError(null);
            try {
              await api(`/api/users/${person.id}`, { method: "DELETE" });
              await onChanged();
            } catch (err) {
              setError(errorText(err, t));
            }
          }}
        >
          {t("hotel.delete")}
        </Button>
      </div>
      {error ? <p className="mt-2 text-sm text-badge">{error}</p> : null}
      {editing ? (
        <form
          className="mt-3 grid gap-3"
          onSubmit={async (event) => {
            event.preventDefault();
            const form = new FormData(event.currentTarget);
            setError(null);
            try {
              await api(`/api/users/${person.id}`, {
                method: "PATCH",
                body: JSON.stringify({
                  name: String(form.get("name")),
                  phone: String(form.get("phone")),
                  role: String(form.get("role")),
                  hotelId: String(form.get("hotelId") || "") || null,
                }),
              });
              setEditing(false);
              await onChanged();
            } catch (err) {
              setError(errorText(err, t));
            }
          }}
        >
          <Field name="name" label="Name" defaultValue={person.name} required />
          <Field name="phone" label="Phone" defaultValue={person.phone} />
          <SelectField name="role" label="Role" defaultValue={person.role}>
            <option value="hotel_owner">Hotel owner</option>
            <option value="hotel_staff">Hotel staff</option>
            <option value="delivery">Delivery worker</option>
            <option value="customer">Customer</option>
            <option value="admin">Admin</option>
          </SelectField>
          <SelectField name="hotelId" label="Hotel" defaultValue={person.hotelId ?? ""}>
            <option value="">None</option>
            {hotels.map((hotel) => (
              <option key={hotel.id} value={hotel.id}>
                {hotel.name}
              </option>
            ))}
          </SelectField>
          <Button>{t("hotel.saveChanges")}</Button>
        </form>
      ) : null}
    </Card>
  );
}

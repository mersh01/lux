"use client";

import { useState } from "react";
import { AppHeader } from "@/components/layout/AppShell";
import { AccessGate } from "@/components/hotel/AccessGate";
import { Button } from "@/components/ui/Button";
import { Card, EmptyState, StatusBadge } from "@/components/ui/Primitives";
import { Field } from "@/components/ui/Fields";
import { api } from "@/lib/api";
import { errorText } from "@/lib/errorText";
import { formatMoney } from "@/lib/format";
import { hasPerm } from "@/lib/permissions";
import { useApp, useQuery } from "@/lib/store";
import type { Booking, BookingStatus, Room, RoomStatus } from "@/lib/types";

const STATUSES: RoomStatus[] = ["available", "occupied", "cleaning", "maintenance"];

export default function HotelRoomsPage() {
  const { user, t } = useApp();
  const { data: rooms, reload: reloadRooms } = useQuery<Room[]>("/api/rooms");
  const { data: bookings, reload: reloadBookings } = useQuery<Booking[]>("/api/bookings");
  const [error, setError] = useState<string | null>(null);
  const canCreate = Boolean(user && hasPerm(user, "rooms", "create"));
  const canUpdate = Boolean(user && hasPerm(user, "rooms", "update"));
  const canDelete = Boolean(user && hasPerm(user, "rooms", "delete"));

  return (
    <AccessGate module="rooms">
      <div className="-mx-4 -mt-4 mb-4 lg:-mx-6">
        <AppHeader title={t("hotel.rooms")} />
      </div>
      {canCreate ? (
        <Card className="mb-6">
          <h2 className="font-bold">{t("hotel.addRoom")}</h2>
          <form
            className="mt-3 grid gap-3 sm:grid-cols-2 lg:grid-cols-4"
            onSubmit={async (event) => {
              event.preventDefault();
              const formEl = event.currentTarget;
              const form = new FormData(formEl);
              setError(null);
              try {
                await api("/api/rooms", {
                  method: "POST",
                  body: JSON.stringify({
                    number: String(form.get("number")),
                    type: String(form.get("type")),
                    price: Number(form.get("price")),
                    capacity: Number(form.get("capacity")),
                  }),
                });
                formEl.reset();
                await reloadRooms();
              } catch (err) {
                setError(errorText(err, t));
              }
            }}
          >
            <Field name="number" label="Number" required />
            <Field name="type" label="Type" defaultValue="Deluxe" required />
            <Field name="price" type="number" step="0.01" label="Nightly rate" required />
            <Field name="capacity" type="number" label="Guests" defaultValue="2" required />
            {error ? <p className="text-sm text-badge sm:col-span-2 lg:col-span-4">{error}</p> : null}
            <Button className="sm:col-span-2 lg:col-span-4">{t("hotel.saveChanges")}</Button>
          </form>
        </Card>
      ) : null}
      {!rooms?.length ? (
        <EmptyState title="No rooms" body="Create rooms so customers can book from live inventory." />
      ) : (
        <div className="grid gap-3 md:grid-cols-2 xl:grid-cols-3">
          {rooms.map((room) => (
            <RoomCard
              key={room.id}
              room={room}
              canUpdate={canUpdate}
              canDelete={canDelete}
              onChanged={async () => {
                await reloadRooms();
                await reloadBookings();
              }}
            />
          ))}
        </div>
      )}
      <h2 className="mt-8 mb-3 text-lg font-bold">Bookings</h2>
      {canCreate ? (
        <FrontDeskBooking
          rooms={rooms ?? []}
          onCreated={async () => {
            await reloadBookings();
            await reloadRooms();
          }}
        />
      ) : null}
      <div className="mt-4 grid gap-3 md:grid-cols-2">
        {(bookings ?? []).map((booking) => (
          <Card key={booking.id}>
            <div className="flex items-start justify-between">
              <div>
                <p className="font-bold">{booking.guestName}</p>
                <p className="text-sm text-muted">{booking.guestPhone}</p>
              </div>
              <StatusBadge status={booking.status} />
            </div>
            <p className="mt-2 text-sm">
              Room {booking.roomNumber} · {booking.checkIn} → {booking.checkOut}
            </p>
            <p className="mt-1 font-semibold text-primary">{formatMoney(booking.total)}</p>
            {canUpdate ? (
              <div className="mt-3 flex flex-wrap gap-2">
                {(["confirmed", "checked-in", "checked-out"] as BookingStatus[]).map((status) => (
                  <Button
                    key={status}
                    size="sm"
                    variant={booking.status === status ? "primary" : "secondary"}
                    type="button"
                    onClick={async () => {
                      await api(`/api/bookings/${booking.id}`, {
                        method: "PATCH",
                        body: JSON.stringify({ status }),
                      });
                      await reloadBookings();
                      await reloadRooms();
                    }}
                  >
                    {status}
                  </Button>
                ))}
              </div>
            ) : null}
          </Card>
        ))}
      </div>
    </AccessGate>
  );
}

function RoomCard({
  room,
  canUpdate,
  canDelete,
  onChanged,
}: {
  room: Room;
  canUpdate: boolean;
  canDelete: boolean;
  onChanged: () => Promise<void>;
}) {
  const { t } = useApp();
  const [editing, setEditing] = useState(false);
  const [error, setError] = useState<string | null>(null);

  return (
    <Card>
      <div className="flex items-start justify-between gap-3">
        <div>
          <p className="text-lg font-bold">Room {room.number}</p>
          <p className="text-sm text-muted">
            {room.type} · {room.capacity} guests
          </p>
        </div>
        <StatusBadge status={room.status} />
      </div>
      <p className="mt-3 font-semibold">{formatMoney(room.price)} / night</p>
      {canUpdate ? (
        <div className="mt-3 flex flex-wrap gap-2">
          {STATUSES.map((status) => (
            <Button
              key={status}
              size="sm"
              variant={room.status === status ? "primary" : "secondary"}
              type="button"
              onClick={async () => {
                await api(`/api/rooms/${room.id}`, {
                  method: "PATCH",
                  body: JSON.stringify({ status }),
                });
                await onChanged();
              }}
            >
              {status}
            </Button>
          ))}
        </div>
      ) : null}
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
            variant="danger"
            onClick={async () => {
              await api(`/api/rooms/${room.id}`, { method: "DELETE" });
              await onChanged();
            }}
          >
            {t("hotel.delete")}
          </Button>
        ) : null}
      </div>
      {editing && canUpdate ? (
        <form
          className="mt-4 grid gap-3"
          onSubmit={async (event) => {
            event.preventDefault();
            const form = new FormData(event.currentTarget);
            setError(null);
            try {
              await api(`/api/rooms/${room.id}`, {
                method: "PATCH",
                body: JSON.stringify({
                  number: String(form.get("number")),
                  type: String(form.get("type")),
                  price: Number(form.get("price")),
                  capacity: Number(form.get("capacity")),
                }),
              });
              setEditing(false);
              await onChanged();
            } catch (err) {
              setError(errorText(err, t));
            }
          }}
        >
          <Field name="number" label="Number" defaultValue={room.number} required />
          <Field name="type" label="Type" defaultValue={room.type} required />
          <Field name="price" type="number" step="0.01" label="Nightly rate" defaultValue={room.price} required />
          <Field name="capacity" type="number" label="Guests" defaultValue={room.capacity} required />
          {error ? <p className="text-sm text-badge">{error}</p> : null}
          <Button>{t("hotel.saveChanges")}</Button>
        </form>
      ) : null}
    </Card>
  );
}

function FrontDeskBooking({ rooms, onCreated }: { rooms: Room[]; onCreated: () => Promise<void> }) {
  const available = rooms.filter((room) => room.status === "available");
  if (available.length === 0) return null;
  return (
    <Card>
      <h3 className="font-semibold">Front-desk booking</h3>
      <form
        className="mt-3 grid gap-3 md:grid-cols-2"
        onSubmit={async (event) => {
          event.preventDefault();
          const formEl = event.currentTarget;
          const form = new FormData(formEl);
          await api("/api/bookings", {
            method: "POST",
            body: JSON.stringify({
              roomId: String(form.get("roomId")),
              guestName: String(form.get("guestName")),
              guestPhone: String(form.get("guestPhone")),
              checkIn: String(form.get("checkIn")),
              checkOut: String(form.get("checkOut")),
            }),
          });
          formEl.reset();
          await onCreated();
        }}
      >
        <label className="block text-sm font-medium md:col-span-2">
          Room
          <select name="roomId" className="mt-1 h-11 w-full rounded-md border border-line px-3" required>
            {available.map((room) => (
              <option key={room.id} value={room.id}>
                {room.number} · {room.type}
              </option>
            ))}
          </select>
        </label>
        <Field name="guestName" label="Guest name" required />
        <Field name="guestPhone" label="Phone" required />
        <Field name="checkIn" type="date" label="Check-in" required />
        <Field name="checkOut" type="date" label="Check-out" required />
        <Button className="md:col-span-2">Create booking</Button>
      </form>
    </Card>
  );
}

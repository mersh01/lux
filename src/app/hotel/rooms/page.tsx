"use client";

import { useEffect, useState } from "react";
import { AppHeader } from "@/components/layout/AppShell";
import { AccessGate } from "@/components/hotel/AccessGate";
import { StayDatePicker } from "@/components/booking/StayDatePicker";
import { Button } from "@/components/ui/Button";
import { Card, EmptyState, StatusBadge } from "@/components/ui/Primitives";
import { Field, ImageField } from "@/components/ui/Fields";
import { api } from "@/lib/api";
import { errorText } from "@/lib/errorText";
import { formatMoney } from "@/lib/format";
import { hasPerm } from "@/lib/permissions";
import { firstOpenNight, blockedNights, roomIsBookable, stayIsOpen, todayStamp } from "@/lib/roomAvailability";
import { useApp, useQuery } from "@/lib/store";
import type { Booking, BookingStatus, PaymentMethod, Room, RoomStatus } from "@/lib/types";
import type { MsgKey } from "@/lib/i18n";

const STATUSES: RoomStatus[] = ["available", "occupied", "cleaning", "maintenance"];

export default function HotelRoomsPage() {
  const { user, t } = useApp();
  const { data: rooms, reload: reloadRooms } = useQuery<Room[]>("/api/rooms");
  const { data: bookings, reload: reloadBookings } = useQuery<Booking[]>("/api/bookings");
  const [error, setError] = useState<string | null>(null);
  const [image, setImage] = useState("");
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
                    image,
                  }),
                });
                formEl.reset();
                setImage("");
                await reloadRooms();
              } catch (err) {
                setError(errorText(err, t));
              }
            }}
          >
            <Field name="number" label={t("hotel.roomNumber")} required />
            <Field name="type" label={t("hotel.roomType")} defaultValue="Deluxe" required />
            <Field name="price" type="number" step="0.01" label={t("hotel.nightlyRate")} required />
            <Field name="capacity" type="number" label={t("hotel.guests")} defaultValue="2" required />
            <div className="sm:col-span-2 lg:col-span-4">
              <ImageField label={t("hotel.photo")} value={image} onChange={setImage} />
            </div>
            {error ? <p className="text-sm text-badge sm:col-span-2 lg:col-span-4">{error}</p> : null}
            <Button className="sm:col-span-2 lg:col-span-4">{t("hotel.saveChanges")}</Button>
          </form>
        </Card>
      ) : null}
      {!rooms?.length ? (
        <EmptyState title={t("hotel.noRooms")} body={t("hotel.noRoomsBody")} />
      ) : (
        <div className="grid gap-3 sm:grid-cols-2 xl:grid-cols-3">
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
      <h2 className="mt-8 mb-3 text-lg font-bold">{t("hotel.bookings")}</h2>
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
          <Card key={booking.id} padded={false} className="min-w-0">
            {booking.roomImage ? (
              <img src={booking.roomImage} alt="" className="aspect-[16/10] w-full object-cover" />
            ) : null}
            <div className="min-w-0 p-4">
            <div className="flex items-start justify-between">
              <div>
                <p className="font-bold">{booking.guestName}</p>
                <p className="text-sm text-muted">{booking.guestPhone}</p>
              </div>
              <StatusBadge status={booking.status} />
            </div>
            <p className="mt-2 text-sm">
              {booking.roomType ? `${booking.roomType} · ` : null}
              {t("nav.rooms")} {booking.roomNumber} · {booking.checkIn} → {booking.checkOut}
            </p>
            <p className="mt-1 font-semibold text-primary">{formatMoney(booking.total)}</p>
            <p className="mt-1 text-sm">
              {t(`pay.${booking.paymentMethod ?? "cash"}` as MsgKey)} · {t(`pay.${booking.paymentStatus ?? "unpaid"}` as MsgKey)}
            </p>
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
                    {t(`status.${status}` as MsgKey)}
                  </Button>
                ))}
                {booking.paymentStatus !== "paid" ? (
                  <Button
                    size="sm"
                    variant="secondary"
                    type="button"
                    onClick={async () => {
                      await api(`/api/bookings/${booking.id}`, {
                        method: "PATCH",
                        body: JSON.stringify({ collectPay: true }),
                      });
                      await reloadBookings();
                    }}
                  >
                    {t("pay.collect")}
                  </Button>
                ) : null}
              </div>
            ) : null}
            </div>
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
  const [image, setImage] = useState(room.image ?? "");

  return (
    <Card padded={false} className="min-w-0">
      {room.image ? (
        <img src={room.image} alt="" className="aspect-[16/10] w-full object-cover" />
      ) : (
        <div className="grid aspect-[16/10] place-items-center bg-surface-muted text-sm text-muted">{t("hotel.photo")}</div>
      )}
      <div className="min-w-0 p-4">
      <div className="flex items-start justify-between gap-3">
        <div>
          <p className="text-lg font-bold">{t("nav.rooms")} {room.number}</p>
          <p className="text-sm text-muted">
            {room.type} · {room.capacity} {t("hotel.guests").toLowerCase()}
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
                  image,
                }),
              });
              setEditing(false);
              await onChanged();
            } catch (err) {
              setError(errorText(err, t));
            }
          }}
        >
          <Field name="number" label={t("hotel.roomNumber")} defaultValue={room.number} required />
          <Field name="type" label={t("hotel.roomType")} defaultValue={room.type} required />
          <Field name="price" type="number" step="0.01" label={t("hotel.nightlyRate")} defaultValue={room.price} required />
          <Field name="capacity" type="number" label={t("hotel.guests")} defaultValue={room.capacity} required />
          <ImageField label={t("hotel.photo")} value={image} onChange={setImage} />
          {error ? <p className="text-sm text-badge">{error}</p> : null}
          <Button>{t("hotel.saveChanges")}</Button>
        </form>
      ) : null}
      </div>
    </Card>
  );
}

function FrontDeskBooking({ rooms, onCreated }: { rooms: Room[]; onCreated: () => Promise<void> }) {
  const { t } = useApp();
  const [method, setMethod] = useState<PaymentMethod>("cash");
  const [error, setError] = useState<string | null>(null);
  const [pickerKey, setPickerKey] = useState(0);
  const [stay, setStay] = useState({ checkIn: "", checkOut: "" });
  const available = rooms.filter((room) => roomIsBookable(room));
  const [roomId, setRoomId] = useState(available[0]?.id ?? "");
  const selected = available.find((room) => room.id === roomId) ?? available[0];

  useEffect(() => {
    if (!rooms.filter((room) => roomIsBookable(room)).some((room) => room.id === roomId)) {
      setRoomId(rooms.find((room) => roomIsBookable(room))?.id ?? "");
    }
  }, [rooms, roomId]);

  if (available.length === 0) return null;
  return (
    <Card>
      <h3 className="font-semibold">{t("book.room")}</h3>
      <form
        className="mt-3 grid gap-3 md:grid-cols-2"
        onSubmit={async (event) => {
          event.preventDefault();
          const formEl = event.currentTarget;
          const form = new FormData(formEl);
          const checkIn = String(form.get("checkIn"));
          const checkOut = String(form.get("checkOut"));
          setError(null);
          if (!stayIsOpen(checkIn, checkOut, selected?.bookedRanges ?? [])) {
            setError(t("book.overlap"));
            return;
          }
          try {
            await api("/api/bookings", {
              method: "POST",
              body: JSON.stringify({
                roomId: selected?.id ?? roomId,
                guestName: String(form.get("guestName")),
                guestPhone: String(form.get("guestPhone")),
                checkIn,
                checkOut,
                paymentMethod: method,
              }),
            });
            formEl.reset();
            setPickerKey((value) => value + 1);
            await onCreated();
          } catch (err) {
            setError(errorText(err, t));
          }
        }}
      >
        <label className="block text-sm font-medium md:col-span-2">
          {t("book.chooseRoom")}
          <select
            name="roomId"
            className="mt-1 h-11 w-full rounded-md border border-line px-3"
            value={selected?.id ?? roomId}
            onChange={(event) => setRoomId(event.target.value)}
            required
          >
            {available.map((room) => {
              const nextOpen = firstOpenNight(blockedNights(room.bookedRanges ?? []), todayStamp());
              const hint = nextOpen && nextOpen > todayStamp() ? ` · ${nextOpen}` : "";
              return (
                <option key={room.id} value={room.id}>
                  {room.number} · {room.type}
                  {hint}
                </option>
              );
            })}
          </select>
        </label>
        <Field name="guestName" label={t("book.guestName")} required />
        <Field name="guestPhone" label={t("profile.phone")} required />
        <StayDatePicker
          key={`${selected?.id ?? roomId}-${pickerKey}`}
          roomId={selected?.id ?? roomId}
          ranges={selected?.bookedRanges ?? []}
          enabled={Boolean(selected)}
          onStay={(checkIn, checkOut) => setStay({ checkIn, checkOut })}
        />
        <label className="block text-sm font-medium md:col-span-2">
          {t("checkout.payHow")}
          <select
            className="mt-1 h-11 w-full rounded-md border border-line px-3"
            value={method}
            onChange={(event) => setMethod(event.target.value as PaymentMethod)}
          >
            <option value="cash">{t("book.payHotel")}</option>
            <option value="telebirr">{t("checkout.telebirr")}</option>
            <option value="cbe">{t("checkout.cbe")}</option>
            <option value="chapa">{t("checkout.chapa")}</option>
          </select>
        </label>
        {error ? <p className="text-sm text-badge md:col-span-2">{error}</p> : null}
        <Button className="md:col-span-2" disabled={!stayIsOpen(stay.checkIn, stay.checkOut, selected?.bookedRanges ?? [])}>
          {t("book.submit")}
        </Button>
      </form>
    </Card>
  );
}

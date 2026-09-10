"use client";

import { useState } from "react";
import { AppHeader } from "@/components/layout/AppShell";
import { Button } from "@/components/ui/Button";
import { Card, EmptyState, Rating } from "@/components/ui/Primitives";
import { LocationPicker, type PlacePin } from "@/components/maps/LocationPicker";
import { Field, ImageField, SelectField, TextAreaField } from "@/components/ui/Fields";
import { api } from "@/lib/api";
import { errorText } from "@/lib/errorText";
import { hasCoords } from "@/lib/geo";
import { useApp, useQuery } from "@/lib/store";
import type { Hotel, User } from "@/lib/types";

export default function AdminHotelsPage() {
  const { t } = useApp();
  const { data: hotels, reload } = useQuery<Hotel[]>("/api/hotels");
  const { data: users } = useQuery<User[]>("/api/users");
  const owners = (users ?? []).filter((user) => user.role === "hotel_owner" || user.role === "admin");
  const [image, setImage] = useState("");
  const [place, setPlace] = useState<Partial<PlacePin>>({});
  const [pickerKey, setPickerKey] = useState(0);
  const [error, setError] = useState<string | null>(null);

  return (
    <>
      <div className="-mx-4 -mt-4 mb-4 lg:-mx-6">
        <AppHeader title="Hotels" />
      </div>
      <Card className="mb-6">
        <h2 className="font-bold">Create hotel</h2>
        <p className="mt-1 text-sm text-muted">Create a hotel owner on Users first, then attach them here.</p>
        <form
          className="mt-3 grid gap-3 md:grid-cols-2"
          onSubmit={async (event) => {
            event.preventDefault();
            const formEl = event.currentTarget;
            const form = new FormData(formEl);
            setError(null);
            if (!hasCoords(place)) {
              setError(t("map.locationRequired"));
              return;
            }
            try {
              await api("/api/hotels", {
                method: "POST",
                body: JSON.stringify({
                  name: String(form.get("name")),
                  nameAm: String(form.get("nameAm")),
                  nameOm: String(form.get("nameOm")),
                  description: String(form.get("description")),
                  descriptionAm: String(form.get("descriptionAm")),
                  descriptionOm: String(form.get("descriptionOm")),
                  address: place.address?.trim() || "",
                  lat: place.lat,
                  lng: place.lng,
                  packaging: String(form.get("packaging")),
                  kind: String(form.get("kind")),
                  ownerId: String(form.get("ownerId")),
                  image,
                }),
              });
              setImage("");
              setPlace({});
              setPickerKey((value) => value + 1);
              formEl.reset();
              await reload();
            } catch (err) {
              setError(errorText(err, t));
            }
          }}
        >
          <Field name="name" label="Name (English)" required />
          <Field name="nameAm" label="Amharic name" />
          <Field name="nameOm" label="Afaan Oromoo name" />
          <SelectField name="kind" label="Type">
            <option value="both">Hotel + restaurant</option>
            <option value="hotel">Hotel</option>
            <option value="restaurant">Restaurant</option>
          </SelectField>
          <Field name="packaging" label="Packaging" defaultValue="Not specified" />
          <LocationPicker key={pickerKey} value={place} onChange={setPlace} />
          <SelectField name="ownerId" label="Owner" required>
            <option value="">Select owner</option>
            {owners.map((owner) => (
              <option key={owner.id} value={owner.id}>
                {owner.name} · {owner.email}
              </option>
            ))}
          </SelectField>
          <div className="md:col-span-2">
            <TextAreaField name="description" label="Description (English)" />
          </div>
          <TextAreaField name="descriptionAm" label="Amharic description" />
          <TextAreaField name="descriptionOm" label="Afaan Oromoo description" />
          <div className="md:col-span-2">
            <ImageField label="Cover photo" value={image} onChange={setImage} />
          </div>
          {error ? <p className="text-sm text-badge md:col-span-2">{error}</p> : null}
          <Button className="md:col-span-2">Save hotel</Button>
        </form>
      </Card>
      {!hotels?.length ? (
        <EmptyState title="No hotels" body="Hotels are database records. Create one above." />
      ) : (
        <div className="grid gap-4 md:grid-cols-2">
          {hotels.map((hotel) => (
            <HotelAdminCard key={hotel.id} hotel={hotel} onChanged={reload} />
          ))}
        </div>
      )}
    </>
  );
}

function HotelAdminCard({
  hotel,
  onChanged,
}: {
  hotel: Hotel;
  onChanged: () => Promise<unknown>;
}) {
  const { t } = useApp();
  const [editing, setEditing] = useState(false);
  const [image, setImage] = useState(hotel.image || "");
  const [place, setPlace] = useState<Partial<PlacePin>>({
    lat: hotel.lat,
    lng: hotel.lng,
    address: hotel.address,
  });
  const [error, setError] = useState<string | null>(null);

  return (
    <Card padded={false}>
      {hotel.image ? (
        <img src={hotel.image} alt={hotel.name} className="h-40 w-full object-cover" />
      ) : (
        <div className="grid h-40 place-items-center bg-surface-muted">No photo</div>
      )}
      <div className="p-4">
        <h2 className="text-lg font-bold">{hotel.name}</h2>
        <p className="text-sm capitalize text-muted">{hotel.kind}</p>
        <p className="mt-1 text-sm text-muted">{hotel.address}</p>
        <div className="mt-2">
          <Rating value={hotel.rating} reviews={hotel.reviews} />
        </div>
        <p className="mt-2 text-sm text-muted">
          {hotel.menuCount ?? 0} dishes · {hotel.roomCount ?? 0} rooms
        </p>
        <div className="mt-3 flex flex-wrap gap-2">
          <Button type="button" variant="secondary" size="sm" onClick={() => setEditing((value) => !value)}>
            {editing ? t("hotel.closeForm") : t("hotel.edit")}
          </Button>
          <Button
            type="button"
            variant="secondary"
            size="sm"
            onClick={async () => {
              await api(`/api/hotels/${hotel.id}`, { method: "DELETE" });
              await onChanged();
            }}
          >
            Delete
          </Button>
        </div>
        {editing ? (
          <form
            className="mt-4 grid gap-3"
            onSubmit={async (event) => {
              event.preventDefault();
              const form = new FormData(event.currentTarget);
              setError(null);
              if (!hasCoords(place)) {
                setError(t("map.locationRequired"));
                return;
              }
              try {
                await api(`/api/hotels/${hotel.id}`, {
                  method: "PATCH",
                  body: JSON.stringify({
                    name: String(form.get("name")),
                    nameAm: String(form.get("nameAm")),
                    nameOm: String(form.get("nameOm")),
                    description: String(form.get("description")),
                    descriptionAm: String(form.get("descriptionAm")),
                    descriptionOm: String(form.get("descriptionOm")),
                    address: place.address?.trim() || "",
                    lat: place.lat,
                    lng: place.lng,
                    packaging: String(form.get("packaging")),
                    kind: String(form.get("kind")),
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
            <Field name="name" label="Name (English)" defaultValue={hotel.name} required />
            <Field name="nameAm" label="Amharic name" defaultValue={hotel.nameAm} />
            <Field name="nameOm" label="Afaan Oromoo name" defaultValue={hotel.nameOm} />
            <SelectField name="kind" label="Type" defaultValue={hotel.kind}>
              <option value="both">Hotel + restaurant</option>
              <option value="hotel">Hotel</option>
              <option value="restaurant">Restaurant</option>
            </SelectField>
            <Field name="packaging" label="Packaging" defaultValue={hotel.packaging} />
            <LocationPicker value={place} onChange={setPlace} />
            <TextAreaField name="description" label="Description (English)" defaultValue={hotel.description} />
            <TextAreaField name="descriptionAm" label="Amharic description" defaultValue={hotel.descriptionAm} />
            <TextAreaField name="descriptionOm" label="Afaan Oromoo description" defaultValue={hotel.descriptionOm} />
            <ImageField label="Cover photo" value={image} onChange={setImage} />
            {error ? <p className="text-sm text-badge">{error}</p> : null}
            <Button>{t("hotel.saveChanges")}</Button>
          </form>
        ) : null}
      </div>
    </Card>
  );
}

"use client";

import { useMemo, useState } from "react";
import { AppHeader } from "@/components/layout/AppShell";
import { Button } from "@/components/ui/Button";
import { Rating } from "@/components/ui/Primitives";
import { DataPagination, DataTable, DataTableToolbar, type DataColumn, type DataFilter } from "@/components/ui/DataTable";
import { LocationPicker, type PlacePin } from "@/components/maps/LocationPicker";
import { FeatureSettings } from "@/components/hotel/FeatureSettings";
import { OrderChannelFields } from "@/components/hotel/OrderChannelFields";
import { Field, ImageField, SelectField, TextAreaField } from "@/components/ui/Fields";
import { Modal } from "@/components/ui/Modal";
import { api } from "@/lib/api";
import { errorText } from "@/lib/errorText";
import { hasCoords } from "@/lib/geo";
import { ALL_ORDER_CHANNELS, type OrderChannel, parseOrderChannels } from "@/lib/orderChannels";
import { useApp, useQuery } from "@/lib/store";
import type { Hotel, User } from "@/lib/types";
import { useDataTable } from "@/lib/useDataTable";

export default function AdminHotelsPage() {
  const { t } = useApp();
  const { data: hotels, reload } = useQuery<Hotel[]>("/api/hotels");
  const { data: users } = useQuery<User[]>("/api/users");
  const owners = (users ?? []).filter((user) => user.role === "hotel_owner" || user.role === "admin");
  const [image, setImage] = useState("");
  const [place, setPlace] = useState<Partial<PlacePin>>({});
  const [pickerKey, setPickerKey] = useState(0);
  const [error, setError] = useState<string | null>(null);
  const [showAdd, setShowAdd] = useState(false);
  const [editingId, setEditingId] = useState<string | null>(null);
  const [editImage, setEditImage] = useState("");
  const [editPlace, setEditPlace] = useState<Partial<PlacePin>>({});
  const [rowError, setRowError] = useState<string | null>(null);
  const [addChannels, setAddChannels] = useState<OrderChannel[]>([...ALL_ORDER_CHANNELS]);
  const [editChannels, setEditChannels] = useState<OrderChannel[]>([...ALL_ORDER_CHANNELS]);

  const filters: DataFilter[] = useMemo(
    () => [
      {
        id: "kind",
        label: t("list.type"),
        options: [
          { value: "both", label: "Hotel + restaurant" },
          { value: "hotel", label: "Hotel" },
          { value: "restaurant", label: "Restaurant" },
        ],
      },
    ],
    [t],
  );

  const table = useDataTable<Hotel>({
    rows: hotels ?? [],
    defaultSort: { id: "name", dir: "asc" },
    searchFn: (hotel, q) => [hotel.name, hotel.address, hotel.kind, hotel.packaging].join(" ").toLowerCase().includes(q),
    filterFn: (hotel, active) => !active.kind || hotel.kind === active.kind,
    getSortValue: (hotel, id) => {
      if (id === "name") return hotel.name;
      if (id === "kind") return hotel.kind;
      if (id === "rating") return hotel.rating;
      if (id === "menu") return hotel.menuCount ?? 0;
      if (id === "rooms") return hotel.roomCount ?? 0;
      return hotel.address;
    },
  });

  const columns: DataColumn<Hotel>[] = [
    {
      id: "name",
      header: t("auth.fullName"),
      sortable: true,
      cell: (hotel) => (
        <div className="flex items-center gap-3">
          {hotel.image ? (
            <img src={hotel.image} alt="" className="size-10 rounded-md object-cover" />
          ) : (
            <div className="grid size-10 place-items-center rounded-md bg-surface-muted text-[10px] text-muted">—</div>
          )}
          <div className="min-w-0">
            <p className="truncate font-semibold">{hotel.name}</p>
            <p className="truncate text-xs text-muted">{hotel.address}</p>
          </div>
        </div>
      ),
    },
    { id: "kind", header: t("list.type"), sortable: true, cell: (hotel) => <span className="capitalize">{hotel.kind}</span> },
    {
      id: "rating",
      header: t("sort.rating"),
      sortable: true,
      cell: (hotel) => <Rating value={hotel.rating} reviews={hotel.reviews} compact />,
    },
    { id: "menu", header: t("nav.menu"), sortable: true, cell: (hotel) => hotel.menuCount ?? 0 },
    { id: "rooms", header: t("nav.rooms"), sortable: true, cell: (hotel) => hotel.roomCount ?? 0 },
  ];

  function openEdit(hotel: Hotel) {
    setEditingId(hotel.id);
    setEditImage(hotel.image || "");
    setEditPlace({ lat: hotel.lat, lng: hotel.lng, address: hotel.address });
    setEditChannels(parseOrderChannels(hotel.orderChannels));
    setRowError(null);
  }

  return (
    <>
      <div className="-mx-4 -mt-4 mb-4 lg:-mx-6">
        <AppHeader title={t("nav.hotels")} />
      </div>

      <DataTableToolbar
        query={table.query}
        onQuery={table.setSearch}
        filters={filters}
        filterValues={table.filters}
        onFilter={table.setFilter}
        addLabel={t("list.addHotel")}
        addOpen={showAdd}
        onAddToggle={() => {
          setError(null);
          setShowAdd((value) => {
            if (!value) {
              setPickerKey((key) => key + 1);
              setAddChannels([...ALL_ORDER_CHANNELS]);
            }
            return !value;
          });
        }}
      />

      <Modal
        open={showAdd}
        title={t("list.addHotel")}
        wide
        onClose={() => {
          setShowAdd(false);
          setError(null);
        }}
      >
        <p className="mb-3 text-sm text-muted">Create a hotel owner on Users first, then attach them here.</p>
        <form
          className="grid gap-3 md:grid-cols-2"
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
                  orderChannels: addChannels,
                }),
              });
              setImage("");
              setPlace({});
              setPickerKey((value) => value + 1);
              setAddChannels([...ALL_ORDER_CHANNELS]);
              formEl.reset();
              setShowAdd(false);
              await reload();
            } catch (err) {
              setError(errorText(err, t));
            }
          }}
        >
          <Field name="name" label="Name (English)" required />
          <Field name="nameAm" label="Amharic name" />
          <Field name="nameOm" label="Afaan Oromoo name" />
          <SelectField name="kind" label={t("list.type")}>
            <option value="both">Hotel + restaurant</option>
            <option value="hotel">Hotel</option>
            <option value="restaurant">Restaurant</option>
          </SelectField>
          <Field name="packaging" label="Packaging" defaultValue="Not specified" />
          <div className="md:col-span-2">
            <LocationPicker key={pickerKey} value={place} onChange={setPlace} />
          </div>
          <SelectField name="ownerId" label="Owner" required>
            <option value="">Select owner</option>
            {owners.map((owner) => (
              <option key={owner.id} value={owner.id}>
                {owner.name} · {owner.email}
              </option>
            ))}
          </SelectField>
          <OrderChannelFields value={addChannels} onChange={setAddChannels} />
          <div className="md:col-span-2">
            <TextAreaField name="description" label="Description (English)" />
          </div>
          <TextAreaField name="descriptionAm" label="Amharic description" />
          <TextAreaField name="descriptionOm" label="Afaan Oromoo description" />
          <div className="md:col-span-2">
            <ImageField label="Cover photo" value={image} onChange={setImage} />
          </div>
          {error ? <p className="text-sm text-badge md:col-span-2">{error}</p> : null}
          <Button className="md:col-span-2">{t("list.addHotel")}</Button>
        </form>
      </Modal>

      {rowError ? <p className="mb-3 text-sm text-badge">{rowError}</p> : null}

      <DataTable
        columns={columns}
        rows={table.pageRows}
        rowKey={(hotel) => hotel.id}
        sort={table.sort}
        onSort={table.toggleSort}
        emptyTitle={t("nav.hotels")}
        emptyBody={t("list.emptyBody")}
        expandedId={editingId}
        actions={(hotel) => (
          <div className="flex flex-wrap justify-end gap-2">
            <Button
              type="button"
              size="sm"
              variant="secondary"
              onClick={() => {
                if (editingId === hotel.id) setEditingId(null);
                else openEdit(hotel);
              }}
            >
              {editingId === hotel.id ? t("hotel.closeForm") : t("hotel.edit")}
            </Button>
            <Button
              type="button"
              size="sm"
              variant="danger"
              onClick={async () => {
                await api(`/api/hotels/${hotel.id}`, { method: "DELETE" });
                if (editingId === hotel.id) setEditingId(null);
                await reload();
              }}
            >
              {t("hotel.delete")}
            </Button>
          </div>
        )}
        expandedRow={(hotel) => (
          <>
            <form
              className="grid max-w-4xl gap-3 md:grid-cols-2"
              onSubmit={async (event) => {
                event.preventDefault();
                const form = new FormData(event.currentTarget);
                setRowError(null);
                if (!hasCoords(editPlace)) {
                  setRowError(t("map.locationRequired"));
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
                      address: editPlace.address?.trim() || "",
                      lat: editPlace.lat,
                      lng: editPlace.lng,
                      packaging: String(form.get("packaging")),
                    kind: String(form.get("kind")),
                    image: editImage,
                    orderChannels: editChannels,
                  }),
                });
                setEditingId(null);
                await reload();
              } catch (err) {
                setRowError(errorText(err, t));
              }
            }}
          >
            <Field name="name" label="Name (English)" defaultValue={hotel.name} required />
            <Field name="nameAm" label="Amharic name" defaultValue={hotel.nameAm} />
            <Field name="nameOm" label="Afaan Oromoo name" defaultValue={hotel.nameOm} />
            <SelectField name="kind" label={t("list.type")} defaultValue={hotel.kind}>
              <option value="both">Hotel + restaurant</option>
              <option value="hotel">Hotel</option>
              <option value="restaurant">Restaurant</option>
            </SelectField>
            <Field name="packaging" label="Packaging" defaultValue={hotel.packaging} />
            <LocationPicker value={editPlace} onChange={setEditPlace} />
            <OrderChannelFields value={editChannels} onChange={setEditChannels} />
            <TextAreaField name="description" label="Description (English)" defaultValue={hotel.description} />
            <TextAreaField name="descriptionAm" label="Amharic description" defaultValue={hotel.descriptionAm} />
            <TextAreaField name="descriptionOm" label="Afaan Oromoo description" defaultValue={hotel.descriptionOm} />
            <div className="md:col-span-2">
              <ImageField label="Cover photo" value={editImage} onChange={setEditImage} />
            </div>
            <Button className="md:col-span-2">{t("hotel.saveChanges")}</Button>
          </form>
            <div className="mt-6 border-t border-line pt-6">
              <FeatureSettings hotelId={hotel.id} />
            </div>
          </>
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

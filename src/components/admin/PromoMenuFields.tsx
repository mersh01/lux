"use client";

import { useEffect, useState } from "react";
import { SelectField } from "@/components/ui/Fields";
import { api } from "@/lib/api";
import { pickLocalized } from "@/lib/i18n";
import { useApp } from "@/lib/store";
import type { Hotel, MenuItem } from "@/lib/types";

export function PromoMenuFields({
  hotels,
  defaultHotelId = "",
  defaultMenuItemId = "",
}: {
  hotels: Hotel[];
  defaultHotelId?: string;
  defaultMenuItemId?: string;
}) {
  const { locale, t } = useApp();
  const [hotelId, setHotelId] = useState(defaultHotelId);
  const [menuItemId, setMenuItemId] = useState(defaultMenuItemId);
  const [items, setItems] = useState<MenuItem[]>([]);

  useEffect(() => {
    if (!hotelId) {
      setItems([]);
      return;
    }
    let cancelled = false;
    void api<MenuItem[]>(`/api/menu?hotelId=${encodeURIComponent(hotelId)}`)
      .then((rows) => {
        if (cancelled) return;
        setItems(rows);
        if (menuItemId && !rows.some((row) => row.id === menuItemId)) {
          setMenuItemId("");
        }
      })
      .catch(() => {
        if (!cancelled) setItems([]);
      });
    return () => {
      cancelled = true;
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps -- reload menu when hotel changes
  }, [hotelId]);

  return (
    <>
      <SelectField
        name="hotelId"
        label={t("promo.hotel")}
        required
        value={hotelId}
        onChange={(event) => {
          setHotelId(event.target.value);
          setMenuItemId("");
        }}
      >
        <option value="">{t("promo.hotel")}</option>
        {hotels.map((hotel) => (
          <option key={hotel.id} value={hotel.id}>
            {pickLocalized(locale, hotel.name, hotel.nameAm, hotel.nameOm)}
          </option>
        ))}
      </SelectField>
      <SelectField
        name="menuItemId"
        label={t("promo.menuItem")}
        value={menuItemId}
        onChange={(event) => setMenuItemId(event.target.value)}
        disabled={!hotelId}
      >
        <option value="">{t("promo.menuNone")}</option>
        {items.map((item) => (
          <option key={item.id} value={item.id}>
            {pickLocalized(locale, item.name, item.nameAm, item.nameOm)} · {item.price}
          </option>
        ))}
      </SelectField>
      <p className="text-xs text-muted md:col-span-2">{t("promo.menuItemHelp")}</p>
    </>
  );
}

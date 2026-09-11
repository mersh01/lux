"use client";

import { useRef, useState } from "react";
import { ImagePlus } from "lucide-react";
import { api } from "@/lib/api";
import { fileToReviewImage } from "@/lib/reviewImages";
import { isMsgKey } from "@/lib/i18n";
import { useApp } from "@/lib/store";
import type { Hotel } from "@/lib/types";

export function HotelGallery({
  hotel,
  onHotel,
}: {
  hotel: Hotel;
  onHotel: (next: Hotel) => void;
}) {
  const { t, coords } = useApp();
  const fileRef = useRef<HTMLInputElement>(null);
  const [open, setOpen] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const images = hotel.gallery ?? [];

  async function addFiles(files: FileList | null) {
    if (!files?.length) return;
    setError(null);
    setBusy(true);
    try {
      let nextImages = images;
      for (const file of Array.from(files)) {
        const image = await fileToReviewImage(file);
        const result = await api<{ images: string[] }>(`/api/hotels/${hotel.id}/gallery`, {
          method: "POST",
          body: JSON.stringify({ image, lat: coords?.lat, lng: coords?.lng }),
        });
        nextImages = result.images;
      }
      onHotel({ ...hotel, gallery: nextImages });
    } catch (err) {
      const message = err instanceof Error ? err.message : "";
      setError(isMsgKey(message) ? t(message) : t("reviews.photoFail"));
    } finally {
      setBusy(false);
      if (fileRef.current) fileRef.current.value = "";
    }
  }

  return (
    <section className="mt-5">
      <div className="flex items-center justify-between gap-3">
        <div>
          <h2 className="text-sm font-semibold">{t("reviews.gallery")}</h2>
          <p className="text-xs text-muted">{t("reviews.galleryHint")}</p>
        </div>
        <button
          type="button"
          disabled={busy}
          className="inline-flex items-center gap-1 text-sm font-semibold text-primary"
          onClick={() => fileRef.current?.click()}
        >
          <ImagePlus size={16} />
          {t("reviews.addGallery")}
        </button>
      </div>
      <input ref={fileRef} type="file" accept="image/*" multiple className="hidden" onChange={(event) => void addFiles(event.target.files)} />
      {error ? <p className="mt-2 text-sm text-badge">{error}</p> : null}
      {images.length === 0 ? (
        <p className="mt-3 text-sm text-muted">{t("reviews.galleryEmpty")}</p>
      ) : (
        <div className="no-scrollbar mt-3 flex gap-2 overflow-x-auto">
          {images.map((src) => (
            <button key={src.slice(0, 40)} type="button" className="shrink-0 overflow-hidden rounded-md border border-line" onClick={() => setOpen(src)}>
              <img src={src} alt="" className="h-24 w-28 object-cover" />
            </button>
          ))}
        </div>
      )}
      {open ? (
        <button type="button" className="fixed inset-0 z-40 grid place-items-center bg-black/70 p-4" onClick={() => setOpen(null)}>
          <img src={open} alt="" className="max-h-[85vh] max-w-full rounded-lg object-contain" />
        </button>
      ) : null}
    </section>
  );
}

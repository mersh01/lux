"use client";

import { Button } from "@/components/ui/Button";
import { pickLocalized } from "@/lib/i18n";
import { useApp } from "@/lib/store";
import type { DiningTable, Hotel } from "@/lib/types";
import { Download, Printer } from "lucide-react";
import QRCode from "qrcode";
import { useEffect, useMemo, useState } from "react";

export type TableQrVenue = Pick<Hotel, "name" | "nameAm" | "nameOm" | "image">;

const PRODUCTION_ORIGIN = "https://lux-smoky-sigma.vercel.app";

/** Always encode the public production URL — never a Vercel preview host. */
function tableQrUrl(table: DiningTable) {
  const path = table.qrPath?.startsWith("/")
    ? table.qrPath
    : `/q/${table.token}`;
  if (table.qrUrl?.startsWith("http")) {
    try {
      const host = new URL(table.qrUrl).hostname;
      if (host === "lux-smoky-sigma.vercel.app" || !host.endsWith(".vercel.app")) {
        return table.qrUrl;
      }
    } catch {
      /* fall through */
    }
  }
  return `${PRODUCTION_ORIGIN}${path}`;
}

function tableNumber(label: string) {
  const match = label.match(/(\d+)\s*$/);
  return match?.[1] || label.replace(/^table\s*/i, "").trim() || label;
}

function safeFileName(label: string) {
  return label.replace(/[^\w\-]+/g, "-").replace(/^-|-$/g, "") || "table";
}

function escapeHtml(value: string) {
  return value
    .replaceAll("&", "&amp;")
    .replaceAll("<", "&lt;")
    .replaceAll(">", "&gt;")
    .replaceAll('"', "&quot;")
    .replaceAll("'", "&#39;");
}

function loadImage(src: string): Promise<HTMLImageElement | null> {
  return new Promise((resolve) => {
    const img = new Image();
    img.crossOrigin = "anonymous";
    img.onload = () => resolve(img);
    img.onerror = () => resolve(null);
    img.src = src;
  });
}

async function paintTableCard(opts: {
  qrDataUrl: string;
  tableLabel: string;
  tableNo: string;
  venueName: string;
  venueImage?: string;
  headline: string;
  step1: string;
  step1Sub: string;
  step2: string;
  step2Sub: string;
  poweredBy: string;
}): Promise<string> {
  const width = 750;
  const height = 1100;
  const canvas = document.createElement("canvas");
  canvas.width = width;
  canvas.height = height;
  const ctx = canvas.getContext("2d");
  if (!ctx) return opts.qrDataUrl;

  const navy = "#0b1f3a";
  const gold = "#e8c547";
  const white = "#ffffff";

  // White header
  ctx.fillStyle = white;
  ctx.fillRect(0, 0, width, 340);

  // Navy body
  ctx.fillStyle = navy;
  ctx.fillRect(0, 340, width, height - 340);

  // Gold pointer
  ctx.fillStyle = gold;
  ctx.beginPath();
  ctx.moveTo(width / 2 - 18, 340);
  ctx.lineTo(width / 2 + 18, 340);
  ctx.lineTo(width / 2, 362);
  ctx.closePath();
  ctx.fill();

  // LX badge top-left
  ctx.fillStyle = gold;
  roundRect(ctx, 36, 36, 64, 64, 12);
  ctx.fill();
  ctx.fillStyle = navy;
  ctx.font = "bold 22px system-ui, sans-serif";
  ctx.textAlign = "center";
  ctx.textBaseline = "middle";
  ctx.fillText("LX", 68, 68);

  ctx.fillStyle = navy;
  ctx.font = "600 12px system-ui, sans-serif";
  ctx.textAlign = "left";
  ctx.fillText(opts.poweredBy.toUpperCase(), 112, 58);
  ctx.font = "700 14px system-ui, sans-serif";
  ctx.fillText("LUX", 112, 78);

  // Table badge top-right
  ctx.fillStyle = gold;
  roundRect(ctx, width - 128, 36, 92, 92, 10);
  ctx.fill();
  ctx.fillStyle = navy;
  ctx.font = "700 11px system-ui, sans-serif";
  ctx.textAlign = "center";
  ctx.fillText("TABLE", width - 82, 62);
  ctx.font = "800 36px system-ui, sans-serif";
  ctx.fillText(opts.tableNo.slice(0, 4), width - 82, 98);

  // Restaurant logo + name
  let y = 130;
  if (opts.venueImage) {
    const logo = await loadImage(opts.venueImage);
    if (logo) {
      const size = 72;
      const lx = 36;
      ctx.save();
      roundRect(ctx, lx, y, size, size, 14);
      ctx.clip();
      ctx.drawImage(logo, lx, y, size, size);
      ctx.restore();
      ctx.strokeStyle = "#dbe3ef";
      ctx.lineWidth = 2;
      roundRect(ctx, lx, y, size, size, 14);
      ctx.stroke();

      ctx.fillStyle = navy;
      ctx.textAlign = "left";
      ctx.font = "800 28px system-ui, sans-serif";
      wrapTextLeft(ctx, opts.venueName, 124, y + 28, width - 280, 32);
      y += 88;
    } else {
      ctx.fillStyle = navy;
      ctx.textAlign = "left";
      ctx.font = "800 30px system-ui, sans-serif";
      wrapTextLeft(ctx, opts.venueName, 36, y + 24, width - 180, 34);
      y += 70;
    }
  } else {
    ctx.fillStyle = navy;
    ctx.textAlign = "left";
    ctx.font = "800 30px system-ui, sans-serif";
    wrapTextLeft(ctx, opts.venueName, 36, y + 24, width - 180, 34);
    y += 70;
  }

  // Headline
  ctx.fillStyle = navy;
  ctx.font = "800 34px system-ui, sans-serif";
  ctx.textAlign = "left";
  wrapTextLeft(ctx, opts.headline, 36, Math.max(y + 10, 270), width - 72, 38);

  // Step 1
  let bodyY = 400;
  ctx.fillStyle = "rgba(255,255,255,0.35)";
  ctx.font = "800 64px system-ui, sans-serif";
  ctx.textAlign = "left";
  ctx.fillText("1", 40, bodyY + 20);
  ctx.fillStyle = white;
  ctx.font = "700 26px system-ui, sans-serif";
  ctx.fillText(opts.step1, 110, bodyY);
  ctx.font = "500 18px system-ui, sans-serif";
  ctx.fillStyle = "rgba(255,255,255,0.75)";
  ctx.fillText(opts.step1Sub, 110, bodyY + 32);

  // QR
  const qr = await loadImage(opts.qrDataUrl);
  const qrSize = 360;
  const qrX = (width - qrSize) / 2;
  const qrY = 500;
  ctx.fillStyle = white;
  roundRect(ctx, qrX - 18, qrY - 18, qrSize + 36, qrSize + 36, 8);
  ctx.fill();
  if (qr) ctx.drawImage(qr, qrX, qrY, qrSize, qrSize);

  // Step 2
  const step2Y = qrY + qrSize + 70;
  ctx.fillStyle = "rgba(255,255,255,0.35)";
  ctx.font = "800 64px system-ui, sans-serif";
  ctx.textAlign = "left";
  ctx.fillText("2", 40, step2Y + 20);
  ctx.fillStyle = white;
  ctx.font = "700 26px system-ui, sans-serif";
  ctx.fillText(opts.step2, 110, step2Y);
  ctx.font = "500 18px system-ui, sans-serif";
  ctx.fillStyle = "rgba(255,255,255,0.75)";
  ctx.fillText(opts.step2Sub, 110, step2Y + 32);

  return canvas.toDataURL("image/png");
}

function roundRect(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  w: number,
  h: number,
  r: number,
) {
  const radius = Math.min(r, w / 2, h / 2);
  ctx.beginPath();
  ctx.moveTo(x + radius, y);
  ctx.arcTo(x + w, y, x + w, y + h, radius);
  ctx.arcTo(x + w, y + h, x, y + h, radius);
  ctx.arcTo(x, y + h, x, y, radius);
  ctx.arcTo(x, y, x + w, y, radius);
  ctx.closePath();
}

function wrapTextLeft(
  ctx: CanvasRenderingContext2D,
  text: string,
  x: number,
  y: number,
  maxWidth: number,
  lineHeight: number,
) {
  const words = text.split(/\s+/);
  let line = "";
  let yy = y;
  let lines = 0;
  for (const word of words) {
    const test = line ? `${line} ${word}` : word;
    if (ctx.measureText(test).width > maxWidth && line) {
      ctx.fillText(line, x, yy);
      line = word;
      yy += lineHeight;
      lines += 1;
      if (lines >= 2) break;
    } else {
      line = test;
    }
  }
  if (lines < 2 && line) ctx.fillText(line, x, yy);
}

export function TableQr({
  table,
  venue,
}: {
  table: DiningTable;
  venue?: TableQrVenue | null;
}) {
  const { locale, t } = useApp();
  const [qrDataUrl, setQrDataUrl] = useState<string | null>(null);
  const [cardDataUrl, setCardDataUrl] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);

  const url = useMemo(() => tableQrUrl(table), [table]);
  const venueName = venue
    ? pickLocalized(locale, venue.name, venue.nameAm, venue.nameOm)
    : "Lux";
  const venueImage = venue?.image?.trim() || "";
  const tableNo = tableNumber(table.label);
  const headline = t("table.cardHeadline");
  const step1 = t("table.cardStep1");
  const step1Sub = t("table.cardStep1Sub");
  const step2 = t("table.cardStep2");
  const step2Sub = t("table.cardStep2Sub");
  const poweredBy = t("table.poweredBy");

  useEffect(() => {
    let cancelled = false;
    QRCode.toDataURL(url, {
      width: 512,
      margin: 1,
      errorCorrectionLevel: "H",
      color: { dark: "#0b1f3a", light: "#ffffff" },
    })
      .then(async (value) => {
        if (cancelled) return;
        setQrDataUrl(value);
        const card = await paintTableCard({
          qrDataUrl: value,
          tableLabel: table.label,
          tableNo,
          venueName,
          venueImage: venueImage || undefined,
          headline,
          step1,
          step1Sub,
          step2,
          step2Sub,
          poweredBy,
        });
        if (!cancelled) setCardDataUrl(card);
      })
      .catch(() => {
        if (!cancelled) {
          setQrDataUrl(null);
          setCardDataUrl(null);
        }
      });
    return () => {
      cancelled = true;
    };
  }, [url, table.label, tableNo, venueName, venueImage, headline, step1, step1Sub, step2, step2Sub, poweredBy]);

  function download() {
    if (!cardDataUrl) return;
    const link = document.createElement("a");
    link.href = cardDataUrl;
    link.download = `lux-table-${safeFileName(table.label)}.png`;
    link.click();
  }

  function print() {
    if (!qrDataUrl) return;
    setBusy(true);
    const logoBlock = venueImage
      ? `<img class="venue-logo" src="${escapeHtml(venueImage)}" alt="" />`
      : "";
    const win = window.open("", "_blank", "noopener,noreferrer,width=520,height=820");
    if (!win) {
      setBusy(false);
      return;
    }
    win.document.write(`<!DOCTYPE html>
<html>
<head>
  <meta charset="utf-8" />
  <title>${escapeHtml(venueName)} — ${escapeHtml(table.label)}</title>
  <style>
    * { box-sizing: border-box; }
    @page { size: A5; margin: 10mm; }
    body {
      margin: 0;
      min-height: 100vh;
      display: grid;
      place-items: center;
      background: #d7dee8;
      font-family: system-ui, -apple-system, sans-serif;
    }
    .card {
      width: 100%;
      max-width: 420px;
      overflow: hidden;
      background: #0b1f3a;
      color: #fff;
      box-shadow: 0 18px 40px rgba(0,0,0,.25);
    }
    .top {
      background: #fff;
      color: #0b1f3a;
      padding: 18px 18px 22px;
      position: relative;
    }
    .top-row {
      display: flex;
      justify-content: space-between;
      align-items: flex-start;
      gap: 12px;
    }
    .brand {
      display: flex;
      align-items: center;
      gap: 10px;
    }
    .lx {
      width: 42px;
      height: 42px;
      border-radius: 10px;
      background: #e8c547;
      color: #0b1f3a;
      display: grid;
      place-items: center;
      font-weight: 800;
      letter-spacing: .08em;
      font-size: 14px;
    }
    .powered {
      font-size: 10px;
      font-weight: 700;
      letter-spacing: .14em;
      text-transform: uppercase;
      opacity: .7;
    }
    .lux-word {
      font-size: 13px;
      font-weight: 800;
      letter-spacing: .08em;
    }
    .table-badge {
      min-width: 68px;
      height: 68px;
      border-radius: 10px;
      background: #e8c547;
      color: #0b1f3a;
      display: grid;
      place-items: center;
      text-align: center;
      line-height: 1.05;
      padding: 6px;
    }
    .table-badge small {
      font-size: 10px;
      font-weight: 800;
      letter-spacing: .08em;
    }
    .table-badge strong {
      font-size: 26px;
      font-weight: 800;
    }
    .venue {
      display: flex;
      align-items: center;
      gap: 12px;
      margin-top: 16px;
    }
    .venue-logo {
      width: 56px;
      height: 56px;
      object-fit: cover;
      border-radius: 12px;
      border: 1px solid #dbe3ef;
      background: #fff;
    }
    .venue h1 {
      margin: 0;
      font-size: 22px;
      font-weight: 800;
      line-height: 1.15;
    }
    .headline {
      margin: 16px 0 0;
      font-size: 24px;
      font-weight: 800;
      line-height: 1.15;
      letter-spacing: -0.02em;
      text-transform: uppercase;
    }
    .pointer {
      width: 0;
      height: 0;
      border-left: 12px solid transparent;
      border-right: 12px solid transparent;
      border-top: 14px solid #e8c547;
      margin: 0 auto;
    }
    .body { padding: 18px 18px 28px; }
    .step {
      display: grid;
      grid-template-columns: 42px 1fr;
      gap: 10px;
      align-items: start;
      margin-bottom: 14px;
    }
    .step .n {
      font-size: 42px;
      font-weight: 800;
      line-height: 1;
      color: rgba(255,255,255,.35);
    }
    .step strong {
      display: block;
      font-size: 18px;
      font-weight: 700;
    }
    .step span {
      display: block;
      margin-top: 2px;
      font-size: 13px;
      color: rgba(255,255,255,.72);
    }
    .qr-wrap {
      width: 240px;
      height: 240px;
      margin: 8px auto 18px;
      padding: 12px;
      background: #fff;
      border-radius: 6px;
    }
    .qr-wrap img { width: 100%; height: 100%; display: block; }
    @media print {
      body { background: #fff; print-color-adjust: exact; -webkit-print-color-adjust: exact; }
    }
  </style>
</head>
<body>
  <div class="card">
    <div class="top">
      <div class="top-row">
        <div class="brand">
          <div class="lx">LX</div>
          <div>
            <div class="powered">${escapeHtml(poweredBy)}</div>
            <div class="lux-word">LUX</div>
          </div>
        </div>
        <div class="table-badge">
          <small>TABLE</small>
          <strong>${escapeHtml(tableNo)}</strong>
        </div>
      </div>
      <div class="venue">
        ${logoBlock}
        <h1>${escapeHtml(venueName)}</h1>
      </div>
      <p class="headline">${escapeHtml(headline)}</p>
    </div>
    <div class="pointer"></div>
    <div class="body">
      <div class="step">
        <div class="n">1</div>
        <div>
          <strong>${escapeHtml(step1)}</strong>
          <span>${escapeHtml(step1Sub)}</span>
        </div>
      </div>
      <div class="qr-wrap">
        <img src="${qrDataUrl}" alt="QR code for ${escapeHtml(table.label)}" />
      </div>
      <div class="step">
        <div class="n">2</div>
        <div>
          <strong>${escapeHtml(step2)}</strong>
          <span>${escapeHtml(step2Sub)}</span>
        </div>
      </div>
    </div>
  </div>
  <script>
    window.onload = function () {
      var imgs = Array.prototype.slice.call(document.images || []);
      Promise.all(imgs.map(function (img) {
        if (img.complete) return Promise.resolve();
        return new Promise(function (resolve) {
          img.onload = img.onerror = resolve;
        });
      })).then(function () {
        window.focus();
        window.print();
      });
    };
  </script>
</body>
</html>`);
    win.document.close();
    setBusy(false);
  }

  return (
    <div className="mt-3 flex flex-col items-start gap-3">
      <div className="w-full max-w-[300px] overflow-hidden rounded-lg shadow-card">
        <div className="relative bg-white px-3 pb-4 pt-3 text-[#0b1f3a]">
          <div className="flex items-start justify-between gap-2">
            <div className="flex items-center gap-2">
              <div className="grid h-9 w-9 place-items-center rounded-md bg-primary text-[11px] font-extrabold tracking-[0.12em] text-primary-ink">
                LX
              </div>
              <div>
                <p className="text-[9px] font-bold uppercase tracking-[0.14em] text-[#0b1f3a]/70">
                  {poweredBy}
                </p>
                <p className="text-xs font-extrabold tracking-[0.08em]">LUX</p>
              </div>
            </div>
            <div className="grid h-14 min-w-14 place-items-center rounded-md bg-primary px-2 text-center text-primary-ink">
              <span className="text-[9px] font-extrabold tracking-wide">TABLE</span>
              <span className="text-xl font-extrabold leading-none">{tableNo}</span>
            </div>
          </div>
          <div className="mt-3 flex items-center gap-2.5">
            {venueImage ? (
              // eslint-disable-next-line @next/next/no-img-element
              <img
                src={venueImage}
                alt=""
                className="h-12 w-12 rounded-xl border border-[#dbe3ef] object-cover"
              />
            ) : null}
            <p className="text-base font-extrabold leading-tight">{venueName}</p>
          </div>
          <p className="mt-3 text-[15px] font-extrabold uppercase leading-tight tracking-tight">
            {headline}
          </p>
        </div>
        <div className="bg-[#0b1f3a] px-3 pb-4 pt-0 text-white">
          <div className="mx-auto h-0 w-0 border-l-[10px] border-r-[10px] border-t-[12px] border-l-transparent border-r-transparent border-t-primary" />
          <div className="mt-3 grid grid-cols-[32px_1fr] items-start gap-2">
            <span className="text-3xl font-extrabold leading-none text-white/35">1</span>
            <div>
              <p className="text-sm font-bold">{step1}</p>
              <p className="text-xs text-white/70">{step1Sub}</p>
            </div>
          </div>
          <div className="mx-auto mt-3 w-[180px] rounded bg-white p-2.5">
            {qrDataUrl ? (
              // eslint-disable-next-line @next/next/no-img-element
              <img src={qrDataUrl} alt={`${table.label} QR`} className="h-full w-full" />
            ) : (
              <div className="grid aspect-square place-items-center text-xs text-muted">
                {t("auth.loading")}
              </div>
            )}
          </div>
          <div className="mt-3 grid grid-cols-[32px_1fr] items-start gap-2">
            <span className="text-3xl font-extrabold leading-none text-white/35">2</span>
            <div>
              <p className="text-sm font-bold">{step2}</p>
              <p className="text-xs text-white/70">{step2Sub}</p>
            </div>
          </div>
        </div>
      </div>
      <p className="max-w-full break-all text-xs text-muted">
        {t("table.qr")}: {url}
      </p>
      <div className="flex flex-wrap gap-2">
        <Button
          type="button"
          size="sm"
          variant="secondary"
          icon={Download}
          disabled={!cardDataUrl}
          onClick={download}
        >
          {t("table.downloadQr")}
        </Button>
        <Button
          type="button"
          size="sm"
          variant="secondary"
          icon={Printer}
          disabled={!qrDataUrl || busy}
          onClick={print}
        >
          {t("table.printQr")}
        </Button>
      </div>
    </div>
  );
}

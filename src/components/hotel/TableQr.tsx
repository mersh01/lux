"use client";

import { Button } from "@/components/ui/Button";
import { useApp } from "@/lib/store";
import type { DiningTable } from "@/lib/types";
import { Download, Printer } from "lucide-react";
import QRCode from "qrcode";
import { useEffect, useState } from "react";

function tableQrUrl(qrPath: string) {
  if (typeof window === "undefined") return qrPath;
  return `${window.location.origin}${qrPath}`;
}

function safeFileName(label: string) {
  return label.replace(/[^\w\-]+/g, "-").replace(/^-|-$/g, "") || "table";
}

export function TableQr({ table }: { table: DiningTable }) {
  const { t } = useApp();
  const [dataUrl, setDataUrl] = useState<string | null>(null);
  const url = tableQrUrl(table.qrPath);

  useEffect(() => {
    let cancelled = false;
    QRCode.toDataURL(url, {
      width: 512,
      margin: 2,
      errorCorrectionLevel: "M",
      color: { dark: "#0f172a", light: "#ffffff" },
    })
      .then((value) => {
        if (!cancelled) setDataUrl(value);
      })
      .catch(() => {
        if (!cancelled) setDataUrl(null);
      });
    return () => {
      cancelled = true;
    };
  }, [url]);

  function download() {
    if (!dataUrl) return;
    const link = document.createElement("a");
    link.href = dataUrl;
    link.download = `lux-qr-${safeFileName(table.label)}.png`;
    link.click();
  }

  function print() {
    if (!dataUrl) return;
    const win = window.open("", "_blank", "noopener,noreferrer,width=480,height=640");
    if (!win) return;
    win.document.write(`<!DOCTYPE html>
<html>
<head>
  <meta charset="utf-8" />
  <title>${escapeHtml(table.label)} — QR</title>
  <style>
    * { box-sizing: border-box; }
    body {
      margin: 0;
      min-height: 100vh;
      display: grid;
      place-items: center;
      font-family: Georgia, "Times New Roman", serif;
      color: #0f172a;
      background: #fff;
    }
    .sheet {
      width: 100%;
      max-width: 360px;
      padding: 32px 24px;
      text-align: center;
    }
    h1 {
      margin: 0 0 8px;
      font-size: 28px;
      font-weight: 700;
      letter-spacing: -0.02em;
    }
    p {
      margin: 0 0 20px;
      font-size: 13px;
      color: #64748b;
    }
    img {
      width: 260px;
      height: 260px;
      display: block;
      margin: 0 auto;
    }
    .url {
      margin-top: 16px;
      font-size: 11px;
      word-break: break-all;
      color: #94a3b8;
      font-family: ui-monospace, monospace;
    }
    @media print {
      body { print-color-adjust: exact; -webkit-print-color-adjust: exact; }
    }
  </style>
</head>
<body>
  <div class="sheet">
    <h1>${escapeHtml(table.label)}</h1>
    <p>Scan to order</p>
    <img src="${dataUrl}" alt="QR code for ${escapeHtml(table.label)}" />
    <p class="url">${escapeHtml(url)}</p>
  </div>
  <script>window.onload = function () { window.focus(); window.print(); };</script>
</body>
</html>`);
    win.document.close();
  }

  return (
    <div className="mt-3 flex flex-col items-start gap-3">
      <div className="rounded-lg border border-line bg-white p-3">
        {dataUrl ? (
          // eslint-disable-next-line @next/next/no-img-element
          <img src={dataUrl} alt={`${table.label} QR`} className="h-40 w-40" />
        ) : (
          <div className="grid h-40 w-40 place-items-center text-xs text-muted">{t("auth.loading")}</div>
        )}
      </div>
      <p className="max-w-full break-all text-xs text-muted">
        {t("table.qr")}: {url}
      </p>
      <div className="flex flex-wrap gap-2">
        <Button type="button" size="sm" variant="secondary" icon={Download} disabled={!dataUrl} onClick={download}>
          {t("table.downloadQr")}
        </Button>
        <Button type="button" size="sm" variant="secondary" icon={Printer} disabled={!dataUrl} onClick={print}>
          {t("table.printQr")}
        </Button>
      </div>
    </div>
  );
}

function escapeHtml(value: string) {
  return value
    .replaceAll("&", "&amp;")
    .replaceAll("<", "&lt;")
    .replaceAll(">", "&gt;")
    .replaceAll('"', "&quot;")
    .replaceAll("'", "&#39;");
}

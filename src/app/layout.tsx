import type { Metadata, Viewport } from "next";
import Script from "next/script";
import { Noto_Sans_Ethiopic, Plus_Jakarta_Sans } from "next/font/google";
import { AppProvider } from "@/lib/store";
import "./globals.css";

const jakarta = Plus_Jakarta_Sans({
  subsets: ["latin"],
  variable: "--font-jakarta",
  display: "swap",
});

const ethiopic = Noto_Sans_Ethiopic({
  subsets: ["ethiopic"],
  weight: ["400", "500", "600", "700"],
  variable: "--font-ethiopic",
  display: "swap",
});

export const metadata: Metadata = {
  title: "Lux — Discover. Order. Stay.",
  description:
    "Premium Ethiopian hospitality: restaurants, hotels, delivery, and operations in one platform.",
};

export const viewport: Viewport = {
  width: "device-width",
  initialScale: 1,
  viewportFit: "cover",
  themeColor: "#1c1917",
};

const STRIP_EXTENSION_ATTRS = `
(() => {
  document.documentElement.classList.remove("light");
  const ignore = (event) => {
    const source = event.filename || "";
    const message = event.message || event.reason?.message || String(event.reason || "");
    const stack = event.error?.stack || event.reason?.stack || "";
    if (
      source.includes("chrome-extension://") ||
      stack.includes("chrome-extension://") ||
      message.includes("M_ID")
    ) {
      event.preventDefault();
      event.stopImmediatePropagation();
      return true;
    }
    return false;
  };
  window.addEventListener("error", ignore, true);
  window.addEventListener("unhandledrejection", ignore, true);
  const attrs = [
    "bis_skin_checked",
    "bis_register",
    "data-new-gr-c-s-check-loaded",
    "data-gr-ext-installed",
    "cz-shortcut-listen",
  ];
  const clean = (root) => {
    if (!root) return;
    if (root.nodeType === 1) {
      for (const name of attrs) {
        if (root.hasAttribute?.(name)) root.removeAttribute(name);
      }
    }
    for (const name of attrs) {
      root.querySelectorAll?.("[" + name + "]")?.forEach((el) => el.removeAttribute(name));
    }
  };
  const run = () => clean(document.documentElement);
  run();
  new MutationObserver(run).observe(document.documentElement, {
    attributes: true,
    subtree: true,
    attributeFilter: attrs,
  });
})();
`;

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="en" data-theme="customer" className={`${jakarta.variable} ${ethiopic.variable}`} suppressHydrationWarning>
      <head>
        <Script id="strip-extension-attrs" strategy="beforeInteractive">
          {STRIP_EXTENSION_ATTRS}
        </Script>
      </head>
      <body className={`${jakarta.className} antialiased`} suppressHydrationWarning>
        <AppProvider>{children}</AppProvider>
      </body>
    </html>
  );
}

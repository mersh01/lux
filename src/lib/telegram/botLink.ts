/** Deep link back into the ordering bot after Chapa. */
export function telegramBotUsername() {
  return (process.env.TELEGRAM_BOT_USERNAME || "LuxOrder_bot").replace(/^@/, "").trim();
}

export function telegramBotHttpsUrl(startParam?: string) {
  const user = telegramBotUsername();
  if (startParam) return `https://t.me/${user}?start=${encodeURIComponent(startParam)}`;
  return `https://t.me/${user}`;
}

export function telegramReturnHtml(result: "paid" | "failed" | "pending") {
  const title =
    result === "paid" ? "Payment successful" : result === "failed" ? "Payment failed" : "Payment pending";
  const body =
    result === "paid"
      ? "Opening Telegram… The kitchen has your order."
      : result === "failed"
        ? "Payment did not go through. Opening Telegram — use /pay to try again."
        : "Chapa is still confirming. Opening Telegram — check /status in a moment.";
  const href = telegramBotHttpsUrl(result === "paid" ? "paid" : result === "failed" ? "pay" : "status");
  const tgDeep = `tg://resolve?domain=${telegramBotUsername()}`;

  return `<!DOCTYPE html>
<html lang="en">
<head>
  <meta charset="utf-8"/>
  <meta name="viewport" content="width=device-width,initial-scale=1"/>
  <meta http-equiv="refresh" content="0;url=${href}"/>
  <title>${title}</title>
  <style>
    body{font-family:system-ui,sans-serif;margin:0;min-height:100vh;display:grid;place-items:center;background:#0f172a;color:#f8fafc}
    .card{max-width:22rem;padding:2rem;text-align:center}
    h1{font-size:1.35rem;margin:0 0 .75rem}
    p{margin:0 0 1.25rem;color:#94a3b8;line-height:1.45}
    a{display:inline-block;margin:.35rem;padding:.75rem 1.25rem;border-radius:.5rem;background:#22c55e;color:#052e16;font-weight:700;text-decoration:none}
  </style>
  <script>
    (function () {
      var https = ${JSON.stringify(href)};
      var deep = ${JSON.stringify(tgDeep)};
      try { window.location.replace(deep); } catch (e) {}
      setTimeout(function () { window.location.replace(https); }, 400);
    })();
  </script>
</head>
<body>
  <div class="card">
    <h1>${title}</h1>
    <p>${body}</p>
    <a href="${tgDeep}">Open Telegram app</a>
    <a href="${href}">Open in browser</a>
  </div>
</body>
</html>`;
}

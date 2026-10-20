/** Bounce the phone browser back into the Lux customer app after Chapa. */
const APP_PACKAGE = "com.lux.lux_customer";
const APP_SCHEME = "lux";

export function appDeepLink(result: "paid" | "failed" | "pending") {
  return `${APP_SCHEME}://orders?payment=${encodeURIComponent(result)}`;
}

export function appAndroidIntent(result: "paid" | "failed" | "pending") {
  const path = `orders?payment=${encodeURIComponent(result)}`;
  return `intent://${path}#Intent;scheme=${APP_SCHEME};package=${APP_PACKAGE};end`;
}

export function appReturnHtml(result: "paid" | "failed" | "pending") {
  const title =
    result === "paid" ? "Payment successful" : result === "failed" ? "Payment failed" : "Payment pending";
  const body =
    result === "paid"
      ? "Opening Lux… Your order is paid and the kitchen can see it."
      : result === "failed"
        ? "Payment did not go through. Opening Lux — try Pay again from Orders."
        : "Chapa is still confirming. Opening Lux — pull to refresh Orders in a moment.";
  const deep = appDeepLink(result);
  const intent = appAndroidIntent(result);

  return `<!DOCTYPE html>
<html lang="en">
<head>
  <meta charset="utf-8"/>
  <meta name="viewport" content="width=device-width,initial-scale=1"/>
  <title>${title}</title>
  <style>
    body{font-family:system-ui,sans-serif;margin:0;min-height:100vh;display:grid;place-items:center;background:#161412;color:#f3ede4}
    .card{max-width:22rem;padding:2rem;text-align:center}
    h1{font-size:1.35rem;margin:0 0 .75rem}
    p{margin:0 0 1.25rem;color:#a39b92;line-height:1.45}
    a{display:inline-block;margin:.35rem;padding:.75rem 1.25rem;border-radius:.5rem;background:#d4af37;color:#161412;font-weight:700;text-decoration:none}
  </style>
  <script>
    (function () {
      var deep = ${JSON.stringify(deep)};
      var intent = ${JSON.stringify(intent)};
      try { window.location.replace(deep); } catch (e) {}
      setTimeout(function () {
        try { window.location.replace(intent); } catch (e2) {}
      }, 350);
    })();
  </script>
</head>
<body>
  <div class="card">
    <h1>${title}</h1>
    <p>${body}</p>
    <a href="${deep}">Open Lux app</a>
    <a href="${intent}">Open on Android</a>
  </div>
</body>
</html>`;
}

/**
 * Local Telegram long-polling (no public HTTPS needed).
 * Usage: npm run bot:telegram
 * Keep `npm run dev` running in another terminal.
 */
async function main() {
  const token = process.env.TELEGRAM_BOT_TOKEN?.trim();
  if (!token) {
    console.error("Set TELEGRAM_BOT_TOKEN in .env");
    process.exit(1);
  }

  const base = (process.env.APP_URL || "http://localhost:3000").replace(/\/$/, "");
  const secret = process.env.TELEGRAM_WEBHOOK_SECRET?.trim() || "";

  // Keep retrying — Telegram can time out on some networks.
  for (let attempt = 1; ; attempt++) {
    try {
      await fetch(`https://api.telegram.org/bot${token}/deleteWebhook`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ drop_pending_updates: false }),
      });
      console.log("Webhook cleared; starting poll loop");
      break;
    } catch (err) {
      console.error(`deleteWebhook attempt ${attempt} failed (will retry)`, err);
      await sleep(Math.min(2000 * attempt, 15000));
    }
  }

  console.log(`Polling Telegram → forwarding to ${base}/api/bot/telegram`);

  let offset = 0;
  for (;;) {
    try {
      const res = await fetch(`https://api.telegram.org/bot${token}/getUpdates`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          offset,
          timeout: 25,
          allowed_updates: ["message", "callback_query"],
        }),
      });
      const data = (await res.json()) as {
        ok: boolean;
        result?: { update_id: number }[];
        description?: string;
      };
      if (!data.ok) {
        console.error(data.description);
        await sleep(3000);
        continue;
      }
      for (const update of data.result || []) {
        offset = update.update_id + 1;
        const headers: Record<string, string> = { "Content-Type": "application/json" };
        if (secret) headers["x-telegram-bot-api-secret-token"] = secret;
        const fwd = await fetch(`${base}/api/bot/telegram`, {
          method: "POST",
          headers,
          body: JSON.stringify(update),
        });
        if (!fwd.ok) console.error("Forward failed", fwd.status, await fwd.text());
        else console.log("update", update.update_id);
      }
    } catch (err) {
      console.error(err);
      await sleep(3000);
    }
  }
}

function sleep(ms: number) {
  return new Promise((resolve) => setTimeout(resolve, ms));
}

main();

import { catchRoute, jsonError } from "@/lib/auth";
import { telegramEnabled, telegramSecret, telegramToken } from "@/lib/telegram/config";
import { handleTelegramUpdate } from "@/lib/telegram/handler";
import type { TelegramUpdate } from "@/lib/telegram/api";
import { deleteWebhook, setWebhook } from "@/lib/telegram/api";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

/** Telegram sends updates here. Protect with TELEGRAM_WEBHOOK_SECRET. */
export async function POST(request: Request) {
  try {
    if (!telegramEnabled()) return jsonError("Telegram bot is not configured", 503);

    const secret = telegramSecret();
    if (!secret) return jsonError("Telegram webhook secret is not configured", 503);
    const header = request.headers.get("x-telegram-bot-api-secret-token");
    if (header !== secret) return jsonError("Unauthorized", 401);

    const update = (await request.json()) as TelegramUpdate;
    try {
      await handleTelegramUpdate(update);
    } catch (error) {
      console.error("[telegram webhook]", error);
      // Tell the user something went wrong instead of silent failure.
      const chatId = update.message?.chat?.id ?? update.callback_query?.message?.chat?.id;
      if (chatId) {
        try {
          const { sendMessage } = await import("@/lib/telegram/api");
          const msg =
            error instanceof Error && /Can't reach database|ECONNREFUSED|P1001/i.test(error.message)
              ? "Lux is temporarily offline (database). Please try again in a minute."
              : "Something went wrong on our side. Please try /start again in a moment.";
          await sendMessage(chatId, msg);
        } catch {
          /* ignore notify failure */
        }
      }
    }
    return Response.json({ ok: true });
  } catch (error) {
    console.error("[telegram webhook]", error);
    // Always 200 to Telegram after accept so it does not retry endlessly on app bugs.
    return Response.json({ ok: true });
  }
}

/**
 * Setup helpers (admin-style via query secret):
 * GET /api/bot/telegram?action=set&url=https://your.app
 * GET /api/bot/telegram?action=delete
 * GET /api/bot/telegram  → status
 */
export async function GET(request: Request) {
  try {
    if (!telegramToken()) {
      return Response.json({
        configured: false,
        hint: "Set TELEGRAM_BOT_TOKEN in .env",
      });
    }

    const url = new URL(request.url);
    const action = url.searchParams.get("action");
    const setupKey = process.env.TELEGRAM_SETUP_KEY?.trim() || telegramSecret();
    const key = url.searchParams.get("key") || "";

    if (action === "set" || action === "delete") {
      if (!setupKey || key !== setupKey) return jsonError("Unauthorized", 401);
      if (action === "set" && !telegramSecret()) {
        return jsonError("Telegram webhook secret is not configured", 503);
      }
      if (action === "delete") {
        await deleteWebhook();
        return Response.json({ ok: true, webhook: null });
      }
      const publicUrl = (url.searchParams.get("url") || process.env.APP_URL || "").replace(/\/$/, "");
      if (!publicUrl.startsWith("https://")) {
        return jsonError("Pass ?url=https://your-domain (HTTPS required for Telegram webhooks)", 400);
      }
      const hook = `${publicUrl}/api/bot/telegram`;
      await setWebhook(hook, telegramSecret());
      return Response.json({ ok: true, webhook: hook });
    }

    return Response.json({
      configured: true,
      webhookPath: "/api/bot/telegram",
      hasSecret: Boolean(telegramSecret()),
      localDev: "Run npm run bot:telegram for long-polling while developing",
    });
  } catch (error) {
    return catchRoute(error);
  }
}

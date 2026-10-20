export function telegramToken() {
  return process.env.TELEGRAM_BOT_TOKEN?.trim() || "";
}

export function telegramSecret() {
  return process.env.TELEGRAM_WEBHOOK_SECRET?.trim() || "";
}

export function telegramEnabled() {
  return Boolean(telegramToken());
}

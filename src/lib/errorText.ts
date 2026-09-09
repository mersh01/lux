import { isMsgKey, type MsgKey } from "./i18n";

export function errorText(err: unknown, t: (key: MsgKey) => string) {
  const msg = err instanceof Error ? err.message : "Request failed";
  return isMsgKey(msg) ? t(msg) : msg;
}

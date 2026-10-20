"use client";

import {
  ALL_ORDER_CHANNELS,
  ORDER_CHANNEL_META,
  type OrderChannel,
} from "@/lib/orderChannels";
import { useApp } from "@/lib/store";

export function OrderChannelFields({
  value,
  onChange,
}: {
  value: OrderChannel[];
  onChange: (next: OrderChannel[]) => void;
}) {
  const { t, locale } = useApp();

  function toggle(channel: OrderChannel) {
    const on = value.includes(channel);
    if (on) {
      if (value.length <= 1) return;
      onChange(value.filter((c) => c !== channel));
      return;
    }
    onChange([...value, channel]);
  }

  const label = (channel: OrderChannel) => {
    const row = ORDER_CHANNEL_META[channel];
    if (locale === "am") return row.am;
    if (locale === "om") return row.om;
    return row.en;
  };

  return (
    <div className="md:col-span-2">
      <p className="text-sm font-medium">{t("channel.title")}</p>
      <p className="mt-1 text-xs text-muted">{t("channel.help")}</p>
      <div className="mt-3 grid gap-2 sm:grid-cols-2">
        {ALL_ORDER_CHANNELS.map((channel) => (
          <label
            key={channel}
            className="flex cursor-pointer items-start gap-2 rounded-md border border-line px-3 py-2.5 text-sm hover:bg-surface-muted/40"
          >
            <input
              type="checkbox"
              className="mt-0.5"
              checked={value.includes(channel)}
              onChange={() => toggle(channel)}
            />
            <span className="min-w-0">
              <span className="font-medium">{label(channel)}</span>
              <span className="mt-0.5 block text-xs text-muted">{ORDER_CHANNEL_META[channel].description}</span>
            </span>
          </label>
        ))}
      </div>
    </div>
  );
}

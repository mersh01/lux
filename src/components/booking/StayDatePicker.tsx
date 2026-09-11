"use client";

import { useEffect, useMemo, useRef, useState } from "react";
import { ChevronLeft, ChevronRight } from "lucide-react";
import { useApp } from "@/lib/store";
import type { Locale, MsgKey } from "@/lib/i18n";
import {
  addDays,
  blockedNights,
  canCheckIn,
  canCheckOut,
  firstOpenNight,
  nightsBetween,
  todayStamp,
  type BookedRange,
} from "@/lib/roomAvailability";

const WEEKDAYS: MsgKey[] = ["cal.sun", "cal.mon", "cal.tue", "cal.wed", "cal.thu", "cal.fri", "cal.sat"];
const DATE_LOCALE: Record<Locale, string> = { en: "en-US", am: "am-ET", om: "om-ET" };

function monthStart(year: number, month: number) {
  return { year, month };
}

function shiftMonth(cursor: { year: number; month: number }, delta: number) {
  const next = new Date(cursor.year, cursor.month + delta, 1);
  return { year: next.getFullYear(), month: next.getMonth() };
}

function stampOf(year: number, month: number, day: number) {
  return todayStamp(new Date(year, month, day));
}

function monthCells(year: number, month: number) {
  const pad = new Date(year, month, 1).getDay();
  const last = new Date(year, month + 1, 0).getDate();
  const cells: Array<string | null> = Array.from({ length: pad }, () => null);
  for (let day = 1; day <= last; day += 1) cells.push(stampOf(year, month, day));
  while (cells.length % 7 !== 0) cells.push(null);
  return cells;
}

function inStay(day: string, checkIn: string, checkOut: string) {
  return Boolean(checkIn && checkOut && day >= checkIn && day < checkOut);
}

export function StayDatePicker({
  ranges,
  roomId,
  enabled = true,
  onStay,
}: {
  ranges: BookedRange[];
  roomId: string;
  enabled?: boolean;
  onStay?: (checkIn: string, checkOut: string) => void;
}) {
  const { t, locale } = useApp();
  const today = todayStamp();
  const horizon = addDays(today, 180);
  const blocked = useMemo(() => blockedNights(ranges), [ranges]);
  const rangesRef = useRef(ranges);
  rangesRef.current = ranges;
  const onStayRef = useRef(onStay);
  onStayRef.current = onStay;
  const openFrom = firstOpenNight(blocked, today);
  const [checkIn, setCheckIn] = useState("");
  const [checkOut, setCheckOut] = useState("");
  const [cursor, setCursor] = useState(() => {
    const now = new Date();
    return { year: now.getFullYear(), month: now.getMonth() };
  });

  useEffect(() => {
    setCheckIn("");
    setCheckOut("");
    const next = firstOpenNight(blockedNights(rangesRef.current), todayStamp());
    if (next) {
      const [year, month] = next.split("-").map(Number);
      setCursor({ year, month: month - 1 });
    }
  }, [roomId]);

  useEffect(() => {
    onStayRef.current?.(checkIn, checkOut);
  }, [checkIn, checkOut]);

  const thisMonth = monthStart(new Date().getFullYear(), new Date().getMonth());
  const lastMonth = (() => {
    const [year, month] = horizon.split("-").map(Number);
    return { year, month: month - 1 };
  })();
  const canPrev = cursor.year > thisMonth.year || (cursor.year === thisMonth.year && cursor.month > thisMonth.month);
  const nextCursor = shiftMonth(cursor, 1);
  const canNext =
    nextCursor.year < lastMonth.year || (nextCursor.year === lastMonth.year && nextCursor.month <= lastMonth.month);

  function dayEnabled(day: string) {
    if (!enabled || day > horizon) return false;
    if (!checkIn || checkOut) return canCheckIn(day, blocked, today);
    return day === checkIn || canCheckOut(day, checkIn, blocked);
  }

  function onPick(day: string) {
    if (!dayEnabled(day)) return;
    if (checkIn && !checkOut && day === checkIn) {
      setCheckIn("");
      setCheckOut("");
      return;
    }
    if (!checkIn || checkOut) {
      if (canCheckIn(day, blocked, today)) {
        setCheckIn(day);
        setCheckOut("");
      }
      return;
    }
    if (canCheckOut(day, checkIn, blocked)) setCheckOut(day);
  }

  const nights = nightsBetween(checkIn, checkOut);
  const swipeX = useRef<number | null>(null);
  const monthTitle = new Date(cursor.year, cursor.month, 1).toLocaleDateString(DATE_LOCALE[locale], {
    month: "long",
    year: "numeric",
  });

  function onSwipeStart(clientX: number) {
    swipeX.current = clientX;
  }

  function onSwipeEnd(clientX: number) {
    if (swipeX.current == null) return;
    const dx = clientX - swipeX.current;
    swipeX.current = null;
    if (dx <= -40 && canNext && enabled) setCursor((current) => shiftMonth(current, 1));
    if (dx >= 40 && canPrev && enabled) setCursor((current) => shiftMonth(current, -1));
  }

  return (
    <div className="md:col-span-2">
      <input type="hidden" name="checkIn" value={checkIn} />
      <input type="hidden" name="checkOut" value={checkOut} />
      <div className="mb-2 flex flex-wrap items-end justify-between gap-2">
        <div>
          <p className="text-sm font-medium">{t("book.pickDates")}</p>
          <p className="text-sm text-muted">
            {!enabled
              ? t("book.selectRoom")
              : !checkIn
                ? t("book.pickCheckIn")
                : !checkOut
                  ? t("book.pickCheckOut")
                  : `${checkIn} → ${checkOut} · ${t("book.nights", { n: nights })}`}
          </p>
        </div>
        {openFrom && openFrom > today ? <p className="text-xs text-muted">{t("book.availableFrom", { date: openFrom })}</p> : null}
      </div>
      <div className="rounded-lg border border-line bg-surface p-3">
        <div className="mb-3 flex items-center justify-between">
          <button
            type="button"
            className="grid h-9 w-9 place-items-center rounded-md border border-line disabled:opacity-30"
            disabled={!canPrev || !enabled}
            onClick={() => setCursor((current) => shiftMonth(current, -1))}
            aria-label="Previous month"
          >
            <ChevronLeft size={18} />
          </button>
          <p className="text-sm font-semibold capitalize">{monthTitle}</p>
          <button
            type="button"
            className="grid h-9 w-9 place-items-center rounded-md border border-line disabled:opacity-30"
            disabled={!canNext || !enabled}
            onClick={() => setCursor((current) => shiftMonth(current, 1))}
            aria-label="Next month"
          >
            <ChevronRight size={18} />
          </button>
        </div>
        <div
          className="touch-pan-y"
          onPointerDown={(event) => {
            if (event.pointerType === "mouse" && event.buttons !== 1) return;
            onSwipeStart(event.clientX);
          }}
          onPointerUp={(event) => onSwipeEnd(event.clientX)}
          onPointerCancel={() => {
            swipeX.current = null;
          }}
        >
          <MonthGrid
            year={cursor.year}
            month={cursor.month}
            t={t}
            today={today}
            blocked={blocked}
            checkIn={checkIn}
            checkOut={checkOut}
            enabled={enabled}
            dayEnabled={dayEnabled}
            onPick={onPick}
          />
        </div>
        <div className="mt-3 flex flex-wrap gap-3 text-xs text-muted">
          <span className="inline-flex items-center gap-1.5">
            <span className="h-3 w-3 rounded-sm bg-header" /> {t("book.checkIn")} / {t("book.checkOut")}
          </span>
          <span className="inline-flex items-center gap-1.5">
            <span className="h-3 w-3 rounded-sm bg-surface-muted ring-1 ring-line" /> {t("book.bookedDay")}
          </span>
        </div>
      </div>
    </div>
  );
}

function MonthGrid({
  year,
  month,
  t,
  today,
  blocked,
  checkIn,
  checkOut,
  enabled,
  dayEnabled,
  onPick,
}: {
  year: number;
  month: number;
  t: (key: MsgKey, vars?: Record<string, string | number>) => string;
  today: string;
  blocked: Set<string>;
  checkIn: string;
  checkOut: string;
  enabled: boolean;
  dayEnabled: (day: string) => boolean;
  onPick: (day: string) => void;
}) {
  const cells = monthCells(year, month);

  return (
    <div>
      <div className="grid grid-cols-7 gap-1 text-center text-[11px] font-medium text-muted">
        {WEEKDAYS.map((key) => (
          <span key={key}>{t(key)}</span>
        ))}
      </div>
      <div className="mt-1 grid grid-cols-7 gap-1">
        {cells.map((day, index) => {
          if (!day) return <span key={`empty-${index}`} />;
          const booked = blocked.has(day);
          const past = day < today;
          const active = dayEnabled(day);
          const start = day === checkIn;
          const end = day === checkOut;
          const mid = inStay(day, checkIn, checkOut);
          return (
            <button
              key={day}
              type="button"
              disabled={!enabled || !active}
              onClick={() => onPick(day)}
              aria-label={`${day}${booked ? ` · ${t("book.bookedDay")}` : ""}`}
              className={`h-9 rounded-md text-sm ${
                start || end
                  ? "bg-header font-semibold text-header-ink"
                  : mid
                    ? "bg-header/15 font-medium"
                    : active
                      ? "hover:bg-primary-soft"
                      : booked || past
                        ? "cursor-not-allowed text-muted/40 line-through"
                        : "text-muted/40"
              }`}
            >
              {Number(day.slice(8))}
            </button>
          );
        })}
      </div>
    </div>
  );
}

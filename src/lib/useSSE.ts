"use client";

import { useEffect, useRef, useState } from "react";

const DEFAULT_EVENTS = [
  "connected",
  "order:update",
  "order:new",
  "order:advance",
  "job:new",
  "job:assigned",
  "job:update",
  "status:change",
  "ticket:new",
  "notification",
];

export function useSSE(
  path: string | null,
  onEvent: (type: string, data: unknown) => void,
  customEvents?: string[],
): { connected: boolean } {
  const [connected, setConnected] = useState(false);
  const onEventRef = useRef(onEvent);
  onEventRef.current = onEvent;

  useEffect(() => {
    if (!path || typeof window === "undefined" || typeof EventSource === "undefined") {
      setConnected(false);
      return;
    }

    let active = true;
    let eventSource: EventSource | null = null;
    let reconnectTimeout: ReturnType<typeof setTimeout> | null = null;
    let attempts = 0;

    function connect() {
      if (!active || !path) return;

      try {
        const es = new EventSource(path);
        eventSource = es;

        es.onopen = () => {
          if (!active) return;
          setConnected(true);
          attempts = 0;
        };

        const dispatch = (type: string, evt: MessageEvent) => {
          if (!active) return;
          let data: unknown = evt.data;
          if (typeof evt.data === "string") {
            try {
              data = JSON.parse(evt.data);
            } catch {
              data = evt.data;
            }
          }
          if (type === "connected") {
            setConnected(true);
          }
          onEventRef.current(type, data);
        };

        es.onmessage = (evt) => dispatch("message", evt);

        const allEvents = Array.from(new Set([...DEFAULT_EVENTS, ...(customEvents || [])]));
        allEvents.forEach((type) => {
          es.addEventListener(type, (evt) => dispatch(type, evt as MessageEvent));
        });

        es.onerror = () => {
          if (!active) return;
          setConnected(false);
          es.close();

          // Exponential backoff: base 1000ms, factor 2, max 30000ms
          const delay = Math.min(1000 * Math.pow(2, attempts), 30000);
          attempts++;

          reconnectTimeout = setTimeout(() => {
            if (active) {
              connect();
            }
          }, delay);
        };
      } catch {
        if (!active) return;
        setConnected(false);
        const delay = Math.min(1000 * Math.pow(2, attempts), 30000);
        attempts++;
        reconnectTimeout = setTimeout(() => {
          if (active) connect();
        }, delay);
      }
    }

    connect();

    return () => {
      active = false;
      if (reconnectTimeout) {
        clearTimeout(reconnectTimeout);
      }
      if (eventSource) {
        eventSource.close();
        eventSource = null;
      }
      setConnected(false);
    };
  }, [path, customEvents]);

  return { connected };
}

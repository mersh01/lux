/**
 * Server-Sent Events (SSE) helpers.
 *
 * Provides a lightweight pub/sub system for real-time updates
 * across kitchen displays, waiter dashboards, customer order tracking,
 * and delivery rider job feeds.
 */

export type SSEChannel =
  | `hotel:${string}`      // hotel-level events (orders, kitchen)
  | `customer:${string}`   // customer-specific events (order updates)
  | `delivery:${string}`   // rider-specific events (job updates)
  | `delivery:all`;        // all delivery riders (new available jobs)

export type SSEEvent = {
  type: string;
  data: unknown;
  timestamp: string;
};

type Listener = (event: SSEEvent) => void;

/**
 * In-memory pub/sub for SSE channels.
 * In production with multiple server instances, replace with Redis pub/sub.
 */
class SSEBus {
  private listeners = new Map<string, Set<Listener>>();

  subscribe(channel: SSEChannel, listener: Listener): () => void {
    if (!this.listeners.has(channel)) {
      this.listeners.set(channel, new Set());
    }
    this.listeners.get(channel)!.add(listener);

    // Return unsubscribe function
    return () => {
      const set = this.listeners.get(channel);
      if (set) {
        set.delete(listener);
        if (set.size === 0) this.listeners.delete(channel);
      }
    };
  }

  publish(channel: SSEChannel, type: string, data: unknown) {
    const event: SSEEvent = {
      type,
      data,
      timestamp: new Date().toISOString(),
    };
    const set = this.listeners.get(channel);
    if (set) {
      for (const listener of set) {
        try {
          listener(event);
        } catch {
          // Listener error should not affect others
        }
      }
    }
  }

  /** Publish to multiple channels at once */
  broadcast(channels: SSEChannel[], type: string, data: unknown) {
    for (const channel of channels) {
      this.publish(channel, type, data);
    }
  }

  /** Get current listener count for monitoring */
  listenerCount(channel?: SSEChannel): number {
    if (channel) return this.listeners.get(channel)?.size ?? 0;
    let total = 0;
    for (const set of this.listeners.values()) total += set.size;
    return total;
  }
}

/** Singleton SSE bus instance */
const globalBus = globalThis as unknown as { __sseBus?: SSEBus };
export const sseBus = globalBus.__sseBus ?? (globalBus.__sseBus = new SSEBus());

/**
 * Create a ReadableStream for SSE responses.
 * Includes automatic heartbeat to keep connections alive.
 */
export function createSSEStream(
  channel: SSEChannel | SSEChannel[],
  options?: { heartbeatMs?: number },
): ReadableStream {
  const heartbeatMs = options?.heartbeatMs ?? 30000;
  const channels = Array.isArray(channel) ? channel : [channel];
  let cleanup: (() => void) | null = null;

  return new ReadableStream({
    start(controller) {
      const encoder = new TextEncoder();

      const send = (event: SSEEvent) => {
        try {
          const lines = [
            `event: ${event.type}`,
            `data: ${JSON.stringify(event.data)}`,
            "",
            "",
          ].join("\n");
          controller.enqueue(encoder.encode(lines));
        } catch {
          // Stream closed
        }
      };

      // Subscribe to channels
      const unsubs = channels.map((ch) => sseBus.subscribe(ch, send));

      // Heartbeat to keep connection alive
      const heartbeat = setInterval(() => {
        try {
          controller.enqueue(encoder.encode(": heartbeat\n\n"));
        } catch {
          clearInterval(heartbeat);
        }
      }, heartbeatMs);

      // Send initial connection event
      send({
        type: "connected",
        data: { channels },
        timestamp: new Date().toISOString(),
      });

      // Cleanup on close
      cleanup = () => {
        unsubs.forEach((unsub) => unsub());
        clearInterval(heartbeat);
      };
    },
    cancel() {
      cleanup?.();
    },
  });
}

/**
 * Helper to create an SSE Response with proper headers.
 */
export function sseResponse(channel: SSEChannel | SSEChannel[]): Response {
  const stream = createSSEStream(channel);
  return new Response(stream, {
    headers: {
      "Content-Type": "text/event-stream",
      "Cache-Control": "no-cache, no-transform",
      Connection: "keep-alive",
      "X-Accel-Buffering": "no",
    },
  });
}

// ─── Event Publishers ────────────────────────────────────────────────────────

/** Notify hotel dashboards of order changes */
export function notifyHotelOrderUpdate(hotelId: string, order: { id: string; status: string; number: number }) {
  sseBus.publish(`hotel:${hotelId}`, "order:update", order);
}

/** Notify hotel dashboards of new orders */
export function notifyHotelNewOrder(hotelId: string, order: { id: string; number: number; type: string }) {
  sseBus.publish(`hotel:${hotelId}`, "order:new", order);
}

/** Notify a customer of their order status change */
export function notifyCustomerOrderUpdate(customerId: string, order: { id: string; status: string; number: number }) {
  sseBus.publish(`customer:${customerId}`, "order:update", order);
}

/** Notify delivery riders of a new available job */
export function notifyDeliveryNewJob(order: { id: string; number: number; hotelId: string; address: string }) {
  sseBus.publish("delivery:all", "job:new", order);
}

/** Notify a specific rider of assignment or update */
export function notifyRiderUpdate(riderId: string, event: string, data: unknown) {
  sseBus.publish(`delivery:${riderId}`, event, data);
}

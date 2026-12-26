import { useEffect } from "react";
import { queryClient } from "./queryClient";

/** Subscribes to /api/events/stream (SSE) to sync orders, menu, and settings in real time. */
export function useRealtimeSync(): void {
  useEffect(() => {
    if (typeof EventSource === "undefined") return;
    let source: EventSource | null = null;
    let retryTimer: ReturnType<typeof setTimeout> | null = null;
    let closed = false;

    const connect = () => {
      if (closed) return;
      source = new EventSource("/api/events/stream");
      source.addEventListener("update", (ev) => {
        try {
          const payload = JSON.parse((ev as MessageEvent<string>).data) as {
            event?: string;
            order_id?: string;
          };
          if (payload.event === "order_updated") {
            void queryClient.invalidateQueries({ queryKey: ["orders"] });
            void queryClient.invalidateQueries({ queryKey: ["admin-stats"] });
            void queryClient.invalidateQueries({ queryKey: ["delivery-orders"] });
            if (payload.order_id) {
              void queryClient.invalidateQueries({ queryKey: ["order", payload.order_id] });
            }
          } else if (payload.event === "menu_updated") {
            void queryClient.invalidateQueries({ queryKey: ["menu"] });
          } else if (payload.event === "settings_updated") {
            void queryClient.invalidateQueries({ queryKey: ["settings"] });
          }
        } catch {
          // ignore malformed event payload
        }
      });
      source.onerror = () => {
        source?.close();
        if (!closed) {
          retryTimer = setTimeout(connect, 4000);
        }
      };
    };

    connect();
    return () => {
      closed = true;
      if (retryTimer) clearTimeout(retryTimer);
      source?.close();
    };
  }, []);
}

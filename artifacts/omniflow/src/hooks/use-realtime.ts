import { useEffect, useRef } from "react";
import { useQueryClient } from "@tanstack/react-query";

const BASE = import.meta.env.BASE_URL.replace(/\/$/, "");

export function useRealtime() {
  const queryClient = useQueryClient();
  const wsRef = useRef<WebSocket | null>(null);
  const reconnectTimer = useRef<ReturnType<typeof setTimeout> | null>(null);

  useEffect(() => {
    function connect() {
      const proto = window.location.protocol === "https:" ? "wss:" : "ws:";
      const host = window.location.host;
      const path = BASE ? `${BASE}/ws` : "/ws";
      const url = `${proto}//${host}${path}`;

      const ws = new WebSocket(url);
      wsRef.current = ws;

      ws.onmessage = (e) => {
        try {
          const msg = JSON.parse(e.data);
          switch (msg.type) {
            case "new_message":
            case "conversation_update":
              queryClient.invalidateQueries({ queryKey: ["/api/conversations"] });
              break;
            case "deal_update":
              queryClient.invalidateQueries({ queryKey: ["/api/deals"] });
              break;
            case "contact_update":
              queryClient.invalidateQueries({ queryKey: ["/api/contacts"] });
              break;
            case "new_lead":
              queryClient.invalidateQueries({ queryKey: ["/api/leads"] });
              break;
          }
        } catch {}
      };

      ws.onclose = () => {
        reconnectTimer.current = setTimeout(connect, 3000);
      };

      ws.onerror = () => {
        ws.close();
      };
    }

    connect();

    return () => {
      wsRef.current?.close();
      if (reconnectTimer.current) clearTimeout(reconnectTimer.current);
    };
  }, [queryClient]);
}

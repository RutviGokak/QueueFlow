
import { useEffect, useRef, useState } from "react";

const MAX_RECONNECT_DELAY = 15000;
const HEARTBEAT_INTERVAL = 25000;

export default function useWebSocket(serviceName, onMessage) {
  const [connectionStatus, setConnectionStatus] =
    useState("disconnected");

  const callbackRef = useRef(onMessage);

  // Keep the latest callback without reconnecting the socket.
  useEffect(() => {
    callbackRef.current = onMessage;
  }, [onMessage]);

  useEffect(() => {
    if (!serviceName) {
      setConnectionStatus("disconnected");
      return;
    }

    let socket;
    let reconnectTimer;
    let heartbeatTimer;
    let shouldReconnect = true;
    let reconnectAttempts = 0;

    const connect = () => {
      if (!shouldReconnect) return;

      setConnectionStatus("connecting");

      const encodedService = encodeURIComponent(serviceName);

      const websocketProtocol =
        window.location.protocol === "https:" ? "wss:" : "ws:";

      const websocketUrl =
        `${websocketProtocol}//${window.location.host}` +
        `/ws/queue/${encodedService}`;

      socket = new WebSocket(websocketUrl);

      socket.onopen = () => {
        reconnectAttempts = 0;
        setConnectionStatus("connected");

        // Keep the connection alive.
        heartbeatTimer = setInterval(() => {
          if (socket?.readyState === WebSocket.OPEN) {
            socket.send("ping");
          }
        }, HEARTBEAT_INTERVAL);
      };

      socket.onmessage = (event) => {
        try {
          const message = JSON.parse(event.data);

          callbackRef.current?.(message);
        } catch (error) {
          console.error("Invalid WebSocket message:", error);
        }
      };

      socket.onerror = () => {
        socket.close();
      };

      socket.onclose = () => {
        clearInterval(heartbeatTimer);

        if (!shouldReconnect) return;

        setConnectionStatus("reconnecting");

        const delay = Math.min(
          1000 * 2 ** reconnectAttempts,
          MAX_RECONNECT_DELAY
        );

        reconnectAttempts += 1;

        reconnectTimer = setTimeout(connect, delay);
      };
    };

    connect();

    return () => {
      shouldReconnect = false;

      clearTimeout(reconnectTimer);
      clearInterval(heartbeatTimer);

      if (socket) {
        socket.close();
      }

      setConnectionStatus("disconnected");
    };
  }, [serviceName]);

  return {
    connectionStatus,
    isConnected: connectionStatus === "connected",
  };
}

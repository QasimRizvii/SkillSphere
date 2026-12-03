import { useEffect, useRef } from "react";
import { io, type Socket } from "socket.io-client";
import { webEnv } from "@/constants/env";
import { useAuthStore } from "@/store/authStore";

function resolveSocketOrigin(apiUrl: string): string {
  try {
    const parsed = new URL(apiUrl);
    return parsed.origin;
  } catch {
    return "http://localhost:4000";
  }
}

export interface RealtimeHandlers {
  onMessageNew?: (payload: unknown) => void;
  onNotificationNew?: (payload: unknown) => void;
  onLiveStatusChanged?: (payload: unknown) => void;
  onDiscussionReply?: (payload: unknown) => void;
  onDiscussionNew?: (payload: unknown) => void;
}

export function useRealtimeSocket(handlers: RealtimeHandlers) {
  const accessToken = useAuthStore((state) => state.accessToken);
  const socketRef = useRef<Socket | null>(null);
  const handlersRef = useRef(handlers);
  handlersRef.current = handlers;

  useEffect(() => {
    if (!accessToken || import.meta.env.MODE === "test") {
      return;
    }

    const origin = resolveSocketOrigin(webEnv.VITE_API_URL);
    const socket = io(origin, {
      auth: { token: accessToken },
      withCredentials: true,
      transports: ["websocket", "polling"],
      reconnection: true,
      reconnectionAttempts: 5,
    });
    socketRef.current = socket;

    socket.on("message:new", (payload) => handlersRef.current.onMessageNew?.(payload));
    socket.on("notification:new", (payload) => handlersRef.current.onNotificationNew?.(payload));
    socket.on("live:status_changed", (payload) =>
      handlersRef.current.onLiveStatusChanged?.(payload),
    );
    socket.on("discussion:reply", (payload) => handlersRef.current.onDiscussionReply?.(payload));
    socket.on("discussion:new", (payload) => handlersRef.current.onDiscussionNew?.(payload));

    return () => {
      socket.close();
      socketRef.current = null;
    };
  }, [accessToken]);

  return socketRef;
}

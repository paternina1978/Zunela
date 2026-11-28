"use client";

import { useEffect, useState } from "react";

export function useOnline() {
  const [online, setOnline] = useState(true);

  useEffect(() => {
    function sync() {
      setOnline(navigator.onLine);
    }
    sync();
    window.addEventListener("online", sync);
    window.addEventListener("offline", sync);
    return () => {
      window.removeEventListener("online", sync);
      window.removeEventListener("offline", sync);
    };
  }, []);

  return online;
}

export function offlineWriteMessage() {
  return "Sin conexión: espera red para guardar este cambio. Lectura y respaldo local siguen disponibles.";
}

/** Tras montar, desplaza a un ancla (#visibilidad, #avisos, …). */
export function useHashScroll(ready: boolean) {
  useEffect(() => {
    if (!ready || typeof window === "undefined") {
      return;
    }
    const hash = window.location.hash.replace(/^#/, "");
    if (!hash) {
      return;
    }
    const target = document.getElementById(hash);
    if (!target) {
      return;
    }
    window.requestAnimationFrame(() => {
      target.scrollIntoView({ behavior: "smooth", block: "start" });
    });
  }, [ready]);
}

/** Recarga cuando Auth/sesión remota ya está lista (evita Descubrir vacío al montar). */
export function useRefreshOnRemoteSession(reload: () => void | Promise<void>, enabled = true) {
  useEffect(() => {
    if (!enabled) {
      return;
    }
    function onSession() {
      void reload();
    }
    window.addEventListener("zunela-session", onSession);
    return () => window.removeEventListener("zunela-session", onSession);
  }, [reload, enabled]);
}

/** Recarga al volver a la pestaña (piloto multi-cuenta sin Realtime). */
export function useRefreshOnFocus(reload: () => void | Promise<void>, enabled = true) {
  useEffect(() => {
    if (!enabled) {
      return;
    }
    function onFocus() {
      void reload();
    }
    function onVisibility() {
      if (document.visibilityState === "visible") {
        onFocus();
      }
    }
    window.addEventListener("focus", onFocus);
    document.addEventListener("visibilitychange", onVisibility);
    return () => {
      window.removeEventListener("focus", onFocus);
      document.removeEventListener("visibilitychange", onVisibility);
    };
  }, [reload, enabled]);
}

/**
 * Polling suave solo con la pestaña visible (piloto sin Realtime).
 * Default 20s: mensajes, conexiones y avisos.
 */
export function useVisiblePoll(
  reload: () => void | Promise<void>,
  intervalMs = 20_000,
  enabled = true,
) {
  useEffect(() => {
    if (!enabled || intervalMs <= 0) {
      return;
    }
    let timer: ReturnType<typeof setInterval> | null = null;

    function stop() {
      if (timer) {
        clearInterval(timer);
        timer = null;
      }
    }

    function tick() {
      if (document.visibilityState === "visible") {
        void reload();
      }
    }

    function start() {
      stop();
      if (document.visibilityState === "visible") {
        timer = setInterval(tick, intervalMs);
      }
    }

    function onVisibility() {
      if (document.visibilityState === "visible") {
        void reload();
        start();
      } else {
        stop();
      }
    }

    start();
    document.addEventListener("visibilitychange", onVisibility);
    return () => {
      stop();
      document.removeEventListener("visibilitychange", onVisibility);
    };
  }, [reload, intervalMs, enabled]);
}

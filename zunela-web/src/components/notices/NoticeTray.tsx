"use client";

import Link from "next/link";
import { useCallback, useEffect, useRef, useState } from "react";
import { useRefreshOnFocus, useRefreshOnRemoteSession, useVisiblePoll } from "@/hooks/useOnline";
import {
  markNoticesSeenAsync,
  noticeKindLabel,
  readVisibleNotices,
  refreshRemoteNotices,
  unreadVisibleCount,
  type Notice,
} from "@/lib/notices";

export function NoticeTray() {
  const [open, setOpen] = useState(false);
  const [items, setItems] = useState<Notice[]>([]);
  const [unread, setUnread] = useState(0);
  const [toast, setToast] = useState<Notice | null>(null);
  const rootRef = useRef<HTMLDivElement>(null);
  const knownIdsRef = useRef<Set<string> | null>(null);
  const toastTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);

  const reload = useCallback(async () => {
    await refreshRemoteNotices();
    const next = readVisibleNotices().slice(0, 8);
    const nextUnread = unreadVisibleCount();
    setItems(next);
    setUnread(nextUnread);

    const ids = new Set(next.map((item) => item.id));
    if (knownIdsRef.current === null) {
      knownIdsRef.current = ids;
      return;
    }
    const fresh = next.find((item) => !item.seen && !knownIdsRef.current?.has(item.id));
    knownIdsRef.current = ids;
    if (fresh) {
      setToast(fresh);
      if (toastTimerRef.current) {
        clearTimeout(toastTimerRef.current);
      }
      toastTimerRef.current = setTimeout(() => setToast(null), 6000);
    }
  }, []);

  useEffect(() => {
    void reload();
    function onNotices() {
      void reload();
    }
    window.addEventListener("zunela-notices", onNotices);
    return () => {
      window.removeEventListener("zunela-notices", onNotices);
      if (toastTimerRef.current) {
        clearTimeout(toastTimerRef.current);
      }
    };
  }, [reload]);

  useRefreshOnRemoteSession(reload);
  useRefreshOnFocus(reload);
  useVisiblePoll(reload, 20_000);

  useEffect(() => {
    if (!open) {
      return;
    }
    function onPointer(event: MouseEvent) {
      if (!rootRef.current?.contains(event.target as Node)) {
        setOpen(false);
      }
    }
    function onKey(event: KeyboardEvent) {
      if (event.key === "Escape") {
        setOpen(false);
      }
    }
    document.addEventListener("mousedown", onPointer);
    document.addEventListener("keydown", onKey);
    return () => {
      document.removeEventListener("mousedown", onPointer);
      document.removeEventListener("keydown", onKey);
    };
  }, [open]);

  function toggle() {
    const next = !open;
    setOpen(next);
    setToast(null);
    if (next) {
      void reload();
    }
  }

  async function markAll() {
    await markNoticesSeenAsync();
    window.dispatchEvent(new Event("zunela-notices"));
    await reload();
  }

  async function openNotice(item: Notice) {
    await markNoticesSeenAsync([item.id]);
    window.dispatchEvent(new Event("zunela-notices"));
    setOpen(false);
    setToast(null);
  }

  return (
    <>
      <div ref={rootRef} className="relative shrink-0">
        <button
          type="button"
          aria-expanded={open}
          aria-haspopup="dialog"
          onClick={toggle}
          className="inline-flex min-h-10 items-center gap-1.5 rounded-full border border-line bg-white px-3 py-2 text-xs font-semibold tracking-wide text-navy uppercase hover:border-teal"
        >
          Avisos
          {unread > 0 ? (
            <span className="rounded-full bg-teal px-1.5 py-0.5 text-[10px] font-bold text-white">
              {unread > 9 ? "9+" : unread}
            </span>
          ) : null}
        </button>

        {open ? (
          <>
            <button
              type="button"
              aria-label="Cerrar avisos"
              className="fixed inset-0 z-40 bg-navy/25 sm:hidden"
              onClick={() => setOpen(false)}
            />
            <div
              role="dialog"
              aria-label="Avisos recientes"
              className="fixed inset-x-0 bottom-0 z-50 max-h-[70vh] overflow-hidden rounded-t-3xl border border-gold/35 bg-card p-4 shadow-[0_-12px_40px_rgba(7,21,31,0.18)] sm:absolute sm:inset-auto sm:right-0 sm:bottom-auto sm:mt-2 sm:max-h-none sm:w-[min(100vw-2rem,20rem)] sm:rounded-2xl sm:p-3 sm:shadow-[0_18px_40px_rgba(7,21,31,0.12)]"
            >
              <div className="mx-auto mb-3 h-1 w-10 rounded-full bg-line sm:hidden" aria-hidden />
              <div className="flex items-center justify-between gap-2 px-1">
                <p className="text-xs font-semibold tracking-wide text-muted uppercase">Recientes</p>
                <button
                  type="button"
                  onClick={markAll}
                  disabled={unread === 0}
                  className="text-xs font-semibold text-teal disabled:opacity-40"
                >
                  Marcar leídos
                </button>
              </div>
              {items.length === 0 ? (
                <p className="mt-3 px-1 text-sm leading-6 text-muted">No hay avisos visibles.</p>
              ) : (
                <ul className="mt-2 max-h-[50vh] space-y-2 overflow-y-auto overscroll-contain sm:max-h-72">
                  {items.map((item) => (
                    <li key={item.id}>
                      <Link
                        href={noticeHref(item)}
                        onClick={() => {
                          void openNotice(item);
                        }}
                        className={`block rounded-xl px-3 py-2.5 text-left hover:bg-cream-deep ${
                          item.seen ? "opacity-80" : "bg-cream-deep/70"
                        }`}
                      >
                        <p className="text-[10px] font-semibold tracking-wide text-gold uppercase">
                          {noticeKindLabel(item.kind)}
                          {!item.seen ? " · nuevo" : ""}
                        </p>
                        <p className="mt-0.5 text-sm leading-5 text-navy">{item.text}</p>
                      </Link>
                    </li>
                  ))}
                </ul>
              )}
              <Link
                href="/cuenta#avisos"
                onClick={() => setOpen(false)}
                className="mt-3 block px-1 pb-[max(0.25rem,env(safe-area-inset-bottom))] text-center text-xs font-semibold text-teal hover:text-teal-deep"
              >
                Ver todos en Cuenta
              </Link>
            </div>
          </>
        ) : null}
      </div>

      {toast && !open ? (
        <div
          role="status"
          aria-live="polite"
          className="pointer-events-none fixed inset-x-3 bottom-[max(1rem,env(safe-area-inset-bottom))] z-[60] sm:inset-x-auto sm:right-4 sm:bottom-4 sm:w-80"
        >
          <div className="pointer-events-auto rounded-2xl border border-gold/40 bg-card p-3 shadow-[0_16px_40px_rgba(7,21,31,0.2)]">
            <div className="flex items-start justify-between gap-2">
              <div className="min-w-0">
                <p className="text-[10px] font-semibold tracking-wide text-gold uppercase">
                  Aviso nuevo · {noticeKindLabel(toast.kind)}
                </p>
                <p className="mt-1 text-sm leading-5 text-navy">{toast.text}</p>
              </div>
              <button
                type="button"
                aria-label="Cerrar aviso"
                onClick={() => setToast(null)}
                className="shrink-0 rounded-lg px-2 py-1 text-xs font-semibold text-muted hover:text-navy"
              >
                Cerrar
              </button>
            </div>
            <div className="mt-3 flex gap-2">
              <Link
                href={noticeHref(toast)}
                onClick={() => {
                  void openNotice(toast);
                }}
                className="inline-flex h-9 flex-1 items-center justify-center rounded-xl bg-teal text-xs font-semibold text-white"
              >
                Ver
              </Link>
              <button
                type="button"
                onClick={() => {
                  setToast(null);
                  setOpen(true);
                  void reload();
                }}
                className="inline-flex h-9 flex-1 items-center justify-center rounded-xl border border-line bg-white text-xs font-semibold text-navy"
              >
                Todos
              </button>
            </div>
          </div>
        </div>
      ) : null}
    </>
  );
}

function noticeHref(item: Notice) {
  const source = item.source || "";
  const matchIn = source.match(/^match-in-(.+)$/);
  if (matchIn) {
    return `/descubrir/personas/${matchIn[1]}`;
  }
  const mensaje = source.match(/^mensaje-(?:seed-)?(.+)$/);
  if (mensaje) {
    return `/mensajes/${mensaje[1]}`;
  }
  const community =
    source.match(/^(?:req-|admit-|reject-|join-|post-|invite-)(.+)$/) ||
    source.match(/^comunidad-(.+)$/);
  if (community) {
    return `/descubrir/comunidades/${community[1]}`;
  }
  if (item.kind === "match") {
    return "/matches";
  }
  if (item.kind === "mensaje") {
    return "/mensajes";
  }
  if (item.kind === "comunidad") {
    return "/descubrir";
  }
  return "/cuenta#avisos";
}

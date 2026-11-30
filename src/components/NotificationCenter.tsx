"use client";

import { useEffect, useState } from "react";
import Link from "next/link";

export interface AppNotification {
  id: string;
  title: string;
  message: string;
  imageUrl?: string;
  linkUrl?: string;
  linkLabel?: string;
  showPopup?: boolean;
  createdAt: string;
}

interface NotificationCenterProps {
  notifications: AppNotification[];
}

const STORAGE_KEY = "lilith_read_notifs_v1";

export default function NotificationCenter({ notifications }: NotificationCenterProps) {
  const [readIds, setReadIds] = useState<string[]>([]);
  const [drawerOpen, setDrawerOpen] = useState(false);
  const [popupNotif, setPopupNotif] = useState<AppNotification | null>(null);

  useEffect(() => {
    try {
      const saved = JSON.parse(localStorage.getItem(STORAGE_KEY) || "[]");
      if (Array.isArray(saved)) setReadIds(saved);
    } catch (_) {}
  }, []);

  useEffect(() => {
    if (!notifications || notifications.length === 0) return;

    let saved: string[] = [];
    try {
      const parsed = JSON.parse(localStorage.getItem(STORAGE_KEY) || "[]");
      if (Array.isArray(parsed)) saved = parsed;
    } catch (_) {}

    const newest = notifications[0];
    if (newest && newest.showPopup && !saved.includes(newest.id)) {
      const timer = setTimeout(() => {
        setPopupNotif(newest);
      }, 1200);
      return () => clearTimeout(timer);
    }
  }, [notifications]);

  const markAsRead = (ids: string[]) => {
    setReadIds((prev) => {
      const merged = Array.from(new Set([...prev, ...ids]));
      try {
        localStorage.setItem(STORAGE_KEY, JSON.stringify(merged.slice(-50)));
      } catch (_) {}
      return merged;
    });
  };

  const unreadCount = (notifications || []).filter((n) => !readIds.includes(n.id)).length;

  const handleOpenDrawer = () => {
    setDrawerOpen((prev) => !prev);
    if (!drawerOpen && notifications.length > 0) {
      markAsRead(notifications.map((n) => n.id));
    }
  };

  const handleClosePopup = () => {
    if (popupNotif) markAsRead([popupNotif.id]);
    setPopupNotif(null);
  };

  if (!notifications || notifications.length === 0) return null;

  return (
    <>
      <div className="relative">
        <button
          type="button"
          onClick={handleOpenDrawer}
          aria-label="Notificações e Novidades"
          className="relative w-9 h-9 rounded-xl bg-white/[0.07] hover:bg-white/[0.12] text-stone-200 flex items-center justify-center transition-colors"
        >
          <svg className="w-4 h-4 sm:w-5 sm:h-5" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={1.9}>
            <path
              strokeLinecap="round"
              strokeLinejoin="round"
              d="M14.857 17.082a23.848 23.848 0 005.454-1.31A8.967 8.967 0 0118 9.75v-.7V9A6 6 0 006 9v.75a8.967 8.967 0 01-2.312 6.022c1.733.64 3.56 1.085 5.455 1.31m5.714 0a24.255 24.255 0 01-5.714 0m5.714 0a3 3 0 11-5.714 0"
            />
          </svg>
          {unreadCount > 0 && (
            <span className="absolute -top-1 -right-1 min-w-[18px] h-[18px] px-1 rounded-full bg-rose-600 text-white text-[10px] font-bold flex items-center justify-center shadow">
              {unreadCount > 9 ? "9+" : unreadCount}
            </span>
          )}
        </button>

        {drawerOpen && (
          <>
            <div
              className="fixed inset-0 z-40"
              onClick={() => setDrawerOpen(false)}
            />
            <div className="fixed sm:absolute right-3 sm:right-0 top-16 sm:top-11 z-50 w-[calc(100vw-24px)] sm:w-96 max-h-[75vh] overflow-y-auto rounded-2xl bg-[#1b0d14] border border-white/10 shadow-2xl p-4 space-y-3">
              <div className="flex items-center justify-between pb-2.5 border-b border-white/10">
                <div className="flex items-center gap-2">
                  <img
                    src="/logo.png"
                    alt="LilithLove"
                    className="w-5 h-5 rounded-md object-contain"
                    onError={(e) => {
                      (e.target as HTMLImageElement).style.display = "none";
                    }}
                  />
                  <span className="text-xs font-bold uppercase tracking-wider text-rose-300">
                    Notificações • LilithLove
                  </span>
                </div>
                <button
                  type="button"
                  onClick={() => setDrawerOpen(false)}
                  className="text-xs text-stone-400 hover:text-white"
                >
                  Fechar ✕
                </button>
              </div>

              <div className="space-y-3">
                {notifications.map((n) => {
                  const isInternal = n.linkUrl?.startsWith("/");
                  return (
                    <div
                      key={n.id}
                      className="rounded-xl bg-white/[0.04] border border-white/[0.07] p-3 space-y-2"
                    >
                      <div className="flex items-start gap-2.5">
                        <img
                          src="/logo.png"
                          alt="LilithLove"
                          className="w-7 h-7 rounded-lg object-contain bg-rose-500/10 p-0.5 shrink-0 mt-0.5 border border-rose-400/20"
                          onError={(e) => {
                            (e.target as HTMLImageElement).style.display = "none";
                          }}
                        />
                        <div className="flex-1 min-w-0">
                          <div className="flex items-start justify-between gap-2">
                            <h4 className="text-xs sm:text-sm font-bold text-white leading-snug">
                              {n.title}
                            </h4>
                            {n.createdAt && (
                              <span className="text-[10px] text-stone-400 shrink-0">
                                {n.createdAt}
                              </span>
                            )}
                          </div>
                          <p className="text-xs text-stone-300 leading-relaxed whitespace-pre-wrap mt-1">
                            {n.message}
                          </p>
                        </div>
                      </div>

                      {n.imageUrl && (
                        <img
                          src={n.imageUrl}
                          alt={n.title}
                          className="w-full h-36 object-cover rounded-lg border border-white/10"
                        />
                      )}

                      {n.linkUrl && (
                        <div className="pt-1">
                          {isInternal ? (
                            <Link
                              href={n.linkUrl}
                              onClick={() => setDrawerOpen(false)}
                              className="inline-block text-xs font-bold text-rose-400 hover:underline"
                            >
                              {n.linkLabel || "Ver agora"} →
                            </Link>
                          ) : (
                            <a
                              href={n.linkUrl}
                              target="_blank"
                              rel="noopener noreferrer"
                              onClick={() => setDrawerOpen(false)}
                              className="inline-block text-xs font-bold text-rose-400 hover:underline"
                            >
                              {n.linkLabel || "Abrir link"} →
                            </a>
                          )}
                        </div>
                      )}
                    </div>
                  );
                })}
              </div>
            </div>
          </>
        )}
      </div>

      {/* Pop-up oficial da plataforma com Logo/Favicon + Imagem */}
      {popupNotif && (
        <div className="fixed inset-0 z-[60] bg-black/75 backdrop-blur-sm flex items-center justify-center p-4">
          <div className="bg-[#1c0d15] border border-rose-400/25 rounded-3xl max-w-sm w-full overflow-hidden shadow-2xl">
            <div className="px-5 py-3.5 bg-[#140a0f] border-b border-white/[0.07] flex items-center justify-between gap-2">
              <div className="flex items-center gap-2.5">
                <img
                  src="/logo.png"
                  alt="LilithLove"
                  className="w-7 h-7 rounded-lg object-contain bg-rose-500/15 p-0.5 border border-rose-400/25"
                  onError={(e) => {
                    (e.target as HTMLImageElement).style.display = "none";
                  }}
                />
                <div className="leading-tight">
                  <span className="text-xs font-serif font-bold text-white block">
                    LilithLove
                  </span>
                  <span className="text-[10px] font-semibold uppercase tracking-wider text-rose-400">
                    Nova Atualização
                  </span>
                </div>
              </div>
              <button
                type="button"
                onClick={handleClosePopup}
                className="w-7 h-7 rounded-full bg-white/10 text-stone-300 text-xs font-bold flex items-center justify-center"
              >
                ✕
              </button>
            </div>

            {popupNotif.imageUrl && (
              <div className="relative w-full h-44 bg-black/30">
                <img
                  src={popupNotif.imageUrl}
                  alt={popupNotif.title}
                  className="w-full h-full object-cover"
                />
              </div>
            )}

            <div className="p-5 space-y-3">
              <h3 className="text-lg font-serif font-bold text-white leading-snug">
                {popupNotif.title}
              </h3>
              <p className="text-xs sm:text-sm text-stone-300 leading-relaxed whitespace-pre-wrap">
                {popupNotif.message}
              </p>

              <div className="pt-2 flex flex-col gap-2">
                {popupNotif.linkUrl && (
                  popupNotif.linkUrl.startsWith("/") ? (
                    <Link
                      href={popupNotif.linkUrl}
                      onClick={handleClosePopup}
                      className="w-full py-3 rounded-xl bg-gradient-to-r from-[#8f1d42] to-[#b52654] text-white font-bold text-xs sm:text-sm text-center shadow-lg"
                    >
                      {popupNotif.linkLabel || "Conferir Agora"} →
                    </Link>
                  ) : (
                    <a
                      href={popupNotif.linkUrl}
                      target="_blank"
                      rel="noopener noreferrer"
                      onClick={handleClosePopup}
                      className="w-full py-3 rounded-xl bg-gradient-to-r from-[#8f1d42] to-[#b52654] text-white font-bold text-xs sm:text-sm text-center shadow-lg"
                    >
                      {popupNotif.linkLabel || "Abrir Link"} →
                    </a>
                  )
                )}

                <button
                  type="button"
                  onClick={handleClosePopup}
                  className="w-full py-2.5 rounded-xl bg-white/5 hover:bg-white/10 text-stone-300 text-xs font-semibold transition-colors"
                >
                  Fechar
                </button>
              </div>
            </div>
          </div>
        </div>
      )}
    </>
  );
}
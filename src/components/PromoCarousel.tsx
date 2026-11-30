"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { isNativeApp } from "@/lib/admob";

export interface BannerItem {
  id: string;
  imageUrl: string;
  title?: string;
  subtitle?: string;
  linkUrl?: string;
  hideOnAndroid?: boolean;
  active: boolean;
}

interface PromoCarouselProps {
  banners: BannerItem[];
}

export default function PromoCarousel({ banners }: PromoCarouselProps) {
  const [nativeMode, setNativeMode] = useState(false);
  const [activeIdx, setActiveIdx] = useState(0);

  useEffect(() => {
    setNativeMode(isNativeApp());
  }, []);

  const visibleBanners = (banners || []).filter(
    (b) => b.active && b.imageUrl?.trim() && !(nativeMode && b.hideOnAndroid)
  );

  useEffect(() => {
    if (visibleBanners.length <= 1) return;
    const interval = setInterval(() => {
      setActiveIdx((prev) => (prev + 1) % visibleBanners.length);
    }, 5500);
    return () => clearInterval(interval);
  }, [visibleBanners.length]);

  useEffect(() => {
    if (activeIdx >= visibleBanners.length) {
      setActiveIdx(0);
    }
  }, [activeIdx, visibleBanners.length]);

  if (visibleBanners.length === 0) return null;

  const current = visibleBanners[activeIdx];
  const isInternalLink = current.linkUrl?.startsWith("/");

  const cardInner = (
    <div className="relative w-full h-36 sm:h-48 rounded-2xl overflow-hidden border border-white/10 bg-[#1a0c13] shadow-lg group">
      <img
        src={current.imageUrl}
        alt={current.title || "Destaque LilithLove"}
        className="w-full h-full object-cover group-hover:scale-[1.02] transition-transform duration-500"
      />
      {(current.title || current.subtitle) && (
        <div className="absolute inset-0 bg-gradient-to-t from-black/85 via-black/30 to-transparent flex flex-col justify-end p-4 sm:p-5 text-left">
          {current.title && (
            <h3 className="text-sm sm:text-lg font-bold text-white leading-snug line-clamp-1">
              {current.title}
            </h3>
          )}
          {current.subtitle && (
            <p className="text-[11px] sm:text-xs text-stone-200/90 mt-0.5 line-clamp-2">
              {current.subtitle}
            </p>
          )}
        </div>
      )}
    </div>
  );

  return (
    <div className="w-full mb-6">
      <div className="relative">
        {current.linkUrl ? (
          isInternalLink ? (
            <Link href={current.linkUrl} className="block">
              {cardInner}
            </Link>
          ) : (
            <a
              href={current.linkUrl}
              target="_blank"
              rel="noopener noreferrer"
              className="block"
            >
              {cardInner}
            </a>
          )
        ) : (
          cardInner
        )}

        {visibleBanners.length > 1 && (
          <>
            <button
              type="button"
              onClick={() =>
                setActiveIdx((prev) => (prev - 1 + visibleBanners.length) % visibleBanners.length)
              }
              aria-label="Banner anterior"
              className="hidden sm:flex absolute left-2.5 top-1/2 -translate-y-1/2 w-8 h-8 rounded-full bg-black/55 hover:bg-black/80 text-white items-center justify-center text-sm transition-colors"
            >
              ‹
            </button>
            <button
              type="button"
              onClick={() => setActiveIdx((prev) => (prev + 1) % visibleBanners.length)}
              aria-label="Próximo banner"
              className="hidden sm:flex absolute right-2.5 top-1/2 -translate-y-1/2 w-8 h-8 rounded-full bg-black/55 hover:bg-black/80 text-white items-center justify-center text-sm transition-colors"
            >
              ›
            </button>
          </>
        )}
      </div>

      {visibleBanners.length > 1 && (
        <div className="flex items-center justify-center gap-1.5 mt-2.5">
          {visibleBanners.map((b, idx) => (
            <button
              key={b.id || idx}
              type="button"
              onClick={() => setActiveIdx(idx)}
              aria-label={`Ir para banner ${idx + 1}`}
              className={`h-1.5 rounded-full transition-all ${
                idx === activeIdx ? "w-5 bg-rose-500" : "w-1.5 bg-white/25 hover:bg-white/40"
              }`}
            />
          ))}
        </div>
      )}
    </div>
  );
}
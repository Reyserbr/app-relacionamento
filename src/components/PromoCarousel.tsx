"use client";

import { useEffect, useMemo, useRef, useState } from "react";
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
  hideAndroidCheckout?: boolean;
}

export default function PromoCarousel({
  banners,
  hideAndroidCheckout = true,
}: PromoCarouselProps) {
  const [nativeMode, setNativeMode] = useState(false);
  const [currentIndex, setCurrentIndex] = useState(0);
  const touchStartX = useRef<number | null>(null);

  useEffect(() => {
    setNativeMode(isNativeApp());
  }, []);

  const visibleBanners = useMemo(() => {
    if (!Array.isArray(banners)) return [];
    return banners.filter((b) => {
      if (!b || !b.active) return false;
      if (!b.imageUrl || !b.imageUrl.trim()) return false;
      if (nativeMode && hideAndroidCheckout && b.hideOnAndroid) return false;
      return true;
    });
  }, [banners, nativeMode, hideAndroidCheckout]);

  useEffect(() => {
    if (currentIndex >= visibleBanners.length) {
      setCurrentIndex(0);
    }
  }, [visibleBanners.length, currentIndex]);

  useEffect(() => {
    if (visibleBanners.length <= 1) return;
    const timer = setInterval(() => {
      setCurrentIndex((prev) => (prev + 1) % visibleBanners.length);
    }, 5500);
    return () => clearInterval(timer);
  }, [visibleBanners.length]);

  if (visibleBanners.length === 0) return null;

  const activeBanner = visibleBanners[currentIndex] || visibleBanners[0];

  const handlePrev = () => {
    setCurrentIndex((prev) =>
      prev === 0 ? visibleBanners.length - 1 : prev - 1
    );
  };

  const handleNext = () => {
    setCurrentIndex((prev) => (prev + 1) % visibleBanners.length);
  };

  const handleTouchStart = (e: React.TouchEvent) => {
    touchStartX.current = e.touches[0]?.clientX ?? null;
  };

  const handleTouchEnd = (e: React.TouchEvent) => {
    if (touchStartX.current === null || visibleBanners.length <= 1) return;
    const endX = e.changedTouches[0]?.clientX ?? touchStartX.current;
    const diff = touchStartX.current - endX;
    if (Math.abs(diff) > 40) {
      if (diff > 0) handleNext();
      else handlePrev();
    }
    touchStartX.current = null;
  };

  const hasText = Boolean(
    activeBanner.title?.trim() || activeBanner.subtitle?.trim()
  );

  const cardInner = (
    <div className="relative w-full aspect-[16/7] sm:aspect-[21/8] rounded-2xl overflow-hidden bg-[#1d0e16] border border-white/10 shadow-xl group">
      <img
        src={activeBanner.imageUrl}
        alt={activeBanner.title || "Destaque LilithLove"}
        className="w-full h-full object-cover transition-transform duration-500 group-hover:scale-[1.02]"
      />

      {hasText && (
        <div className="absolute inset-0 bg-gradient-to-t from-black/85 via-black/30 to-transparent flex flex-col justify-end p-4 sm:p-5">
          {activeBanner.title?.trim() && (
            <h3 className="text-sm sm:text-lg font-bold text-white leading-snug drop-shadow">
              {activeBanner.title}
            </h3>
          )}
          {activeBanner.subtitle?.trim() && (
            <p className="text-[11px] sm:text-xs text-stone-200/90 mt-0.5 line-clamp-2 drop-shadow">
              {activeBanner.subtitle}
            </p>
          )}
        </div>
      )}
    </div>
  );

  const linkUrl = activeBanner.linkUrl?.trim();
  const isExternal = Boolean(linkUrl && /^https?:\/\//i.test(linkUrl));

  return (
    <div
      className="w-full mb-6 relative"
      onTouchStart={handleTouchStart}
      onTouchEnd={handleTouchEnd}
    >
      {linkUrl ? (
        isExternal ? (
          <a
            href={linkUrl}
            target="_blank"
            rel="noopener noreferrer"
            className="block"
          >
            {cardInner}
          </a>
        ) : (
          <Link href={linkUrl} className="block">
            {cardInner}
          </Link>
        )
      ) : (
        cardInner
      )}

      {visibleBanners.length > 1 && (
        <>
          <button
            type="button"
            onClick={handlePrev}
            aria-label="Banner anterior"
            className="hidden sm:flex absolute left-2.5 top-1/2 -translate-y-1/2 w-8 h-8 rounded-full bg-black/55 hover:bg-black/80 text-white items-center justify-center backdrop-blur-sm transition-colors"
          >
            ‹
          </button>
          <button
            type="button"
            onClick={handleNext}
            aria-label="Próximo banner"
            className="hidden sm:flex absolute right-2.5 top-1/2 -translate-y-1/2 w-8 h-8 rounded-full bg-black/55 hover:bg-black/80 text-white items-center justify-center backdrop-blur-sm transition-colors"
          >
            ›
          </button>

          <div className="flex items-center justify-center gap-1.5 mt-2.5">
            {visibleBanners.map((b, idx) => (
              <button
                key={b.id || idx}
                type="button"
                aria-label={`Ir para banner ${idx + 1}`}
                onClick={() => setCurrentIndex(idx)}
                className={`h-1.5 rounded-full transition-all ${
                  idx === currentIndex
                    ? "w-5 bg-rose-500"
                    : "w-1.5 bg-white/25 hover:bg-white/45"
                }`}
              />
            ))}
          </div>
        </>
      )}
    </div>
  );
}
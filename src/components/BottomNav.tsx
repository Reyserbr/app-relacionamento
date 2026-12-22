"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { useAuth } from "@clerk/nextjs";
import { isNativeApp } from "@/lib/admob";

const HIDDEN_PREFIXES = [
  "/chat",
  "/sign-in",
  "/sign-up",
  "/auth",
  "/sso-callback",
  "/admin",
];

export default function BottomNav() {
  const pathname = usePathname();
  const { userId, isLoaded } = useAuth();
  const [liftForNativeAd, setLiftForNativeAd] = useState(false);

  useEffect(() => {
    if (!isNativeApp() || !userId) {
      setLiftForNativeAd(false);
      return;
    }

    const vipTest =
      typeof window !== "undefined" &&
      localStorage.getItem("lilith_vip_test") === "true";
    if (vipTest) {
      setLiftForNativeAd(false);
      return;
    }

    Promise.all([
      fetch("/api/status").then((r) => r.json()).catch(() => ({})),
      fetch("/api/affiliate/config", { cache: "no-store" })
        .then((r) => r.json())
        .catch(() => ({})),
    ]).then(([status, cfg]) => {
      const isVip = Boolean(status?.isPremium);
      const adsOn =
        typeof cfg?.adsEnabled === "boolean" ? cfg.adsEnabled : true;
      setLiftForNativeAd(!isVip && adsOn);
    });
  }, [userId]);

  if (!isLoaded || !userId) return null;
  if (
    pathname &&
    HIDDEN_PREFIXES.some((prefix) => pathname.startsWith(prefix))
  ) {
    return null;
  }

  const tabs = [
    {
      href: "/",
      label: "Início",
      active: pathname === "/",
      icon: (
        <svg
          className="w-5 h-5"
          fill="none"
          viewBox="0 0 24 24"
          stroke="currentColor"
          strokeWidth={1.9}
        >
          <path
            strokeLinecap="round"
            strokeLinejoin="round"
            d="M2.25 12l8.954-8.955c.44-.439 1.152-.439 1.591 0L21.75 12M4.5 9.75v10.125c0 .621.504 1.125 1.125 1.125H9.75v-4.875c0-.621.504-1.125 1.125-1.125h2.25c.621 0 1.125.504 1.125 1.125V21h4.125c.621 0 1.125-.504 1.125-1.125V9.75"
          />
        </svg>
      ),
    },
    {
      href: "/chat/lilith",
      label: "Lilith",
      active: Boolean(pathname?.startsWith("/chat/lilith")),
      icon: (
        <svg
          className="w-5 h-5"
          fill="none"
          viewBox="0 0 24 24"
          stroke="currentColor"
          strokeWidth={1.9}
        >
          <path
            strokeLinecap="round"
            strokeLinejoin="round"
            d="M8 10h.01M12 10h.01M16 10h.01M9 16H5a2 2 0 01-2-2V6a2 2 0 012-2h14a2 2 0 012 2v8a2 2 0 01-2 2h-5l-5 5v-5z"
          />
        </svg>
      ),
    },
    {
      href: "/chat/reconquista",
      label: "Reconquista",
      active: Boolean(pathname?.startsWith("/chat/reconquista")),
      icon: (
        <svg
          className="w-5 h-5"
          fill="none"
          viewBox="0 0 24 24"
          stroke="currentColor"
          strokeWidth={1.9}
        >
          <path
            strokeLinecap="round"
            strokeLinejoin="round"
            d="M21 8.25c0-2.485-2.099-4.5-4.688-4.5-1.935 0-3.597 1.126-4.312 2.733-.715-1.607-2.377-2.733-4.313-2.733C5.1 3.75 3 5.765 3 8.25c0 7.22 9 12 9 12s9-4.78 9-12z"
          />
        </svg>
      ),
    },
    {
      href: "/chat/mistico",
      label: "Oráculo",
      active: Boolean(pathname?.startsWith("/chat/mistico")),
      icon: (
        <svg
          className="w-5 h-5"
          fill="none"
          viewBox="0 0 24 24"
          stroke="currentColor"
          strokeWidth={1.9}
        >
          <path
            strokeLinecap="round"
            strokeLinejoin="round"
            d="M21.752 15.002A9.718 9.718 0 0118 15.75c-5.385 0-9.75-4.365-9.75-9.75 0-1.33.266-2.597.748-3.752A9.753 9.753 0 003 11.25C3 16.635 7.365 21 12.75 21a9.753 9.753 0 009.002-5.998z"
          />
        </svg>
      ),
    },
  ];

  return (
    <nav
      aria-label="Navegação principal"
      className={`md:hidden fixed inset-x-0 z-40 bg-[#140a0f]/95 backdrop-blur-xl border-t border-white/10 ${
        liftForNativeAd ? "bottom-[60px]" : "bottom-0"
      }`}
    >
      <div className="grid grid-cols-4 h-16 max-w-md mx-auto px-1">
        {tabs.map((tab) => (
          <Link
            key={tab.href}
            href={tab.href}
            className={`flex flex-col items-center justify-center gap-1 rounded-xl transition-colors ${
              tab.active
                ? "text-rose-400 font-semibold"
                : "text-stone-400 hover:text-stone-200"
            }`}
          >
            {tab.icon}
            <span className="text-[10px] tracking-tight leading-none">
              {tab.label}
            </span>
          </Link>
        ))}
      </div>
    </nav>
  );
}
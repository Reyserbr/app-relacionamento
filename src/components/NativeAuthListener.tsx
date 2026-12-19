"use client";

import { useEffect } from "react";
import { useRouter } from "next/navigation";
import { isNativeApp } from "@/lib/admob";

export default function NativeAuthListener() {
  const router = useRouter();

  useEffect(() => {
    if (!isNativeApp()) return;

    let removeListener: (() => void) | null = null;

    (async () => {
      try {
        const { App } = await import("@capacitor/app");
        const { Browser } = await import("@capacitor/browser");

        const handle = await App.addListener("appUrlOpen", async ({ url }) => {
          if (!url || !url.startsWith("lilithlove://auth-callback")) return;

          try {
            await Browser.close();
          } catch (_) {}

          try {
            const parsed = new URL(url);
            const ticket = parsed.searchParams.get("ticket");
            if (ticket) {
              router.replace(`/auth/native-finish?ticket=${encodeURIComponent(ticket)}`);
            }
          } catch (_) {}
        });

        removeListener = () => {
          handle.remove();
        };
      } catch (_) {}
    })();

    return () => {
      if (removeListener) removeListener();
    };
  }, [router]);

  return null;
}   
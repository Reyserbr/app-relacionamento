"use client";

import { useEffect } from "react";
import { useRouter } from "next/navigation";
import { isNativeApp } from "@/lib/admob";
import { setAppActiveState } from "@/lib/notifications";

export default function NotificationListener() {
  const router = useRouter();

  useEffect(() => {
    if (!isNativeApp()) return;

    const cleanups: (() => void)[] = [];

    (async () => {
      try {
        const { App } = await import("@capacitor/app");
        const stateHandle = await App.addListener(
          "appStateChange",
          ({ isActive }) => {
            setAppActiveState(isActive);
          }
        );
        cleanups.push(() => {
          stateHandle.remove();
        });
      } catch (_) {}

      try {
        const { LocalNotifications } = await import(
          "@capacitor/local-notifications"
        );
        const actionHandle = await LocalNotifications.addListener(
          "localNotificationActionPerformed",
          (action) => {
            const route = action?.notification?.extra?.route;
            if (typeof route === "string" && route.startsWith("/")) {
              router.push(route);
            }
          }
        );
        cleanups.push(() => {
          actionHandle.remove();
        });
      } catch (_) {}
    })();

    return () => {
      cleanups.forEach((fn) => {
        try {
          fn();
        } catch (_) {}
      });
    };
  }, [router]);

  return null;
}
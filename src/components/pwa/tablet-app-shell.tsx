"use client";

import { useEffect } from "react";

interface WakeLockSentinelLike {
  release: () => Promise<void>;
  addEventListener?: (type: string, listener: () => void) => void;
}

/**
 * Registers the lightweight POS service worker for tablet home-screen installation
 * and requests a Screen Wake Lock so the shop tablet display stays awake.
 */
export function TabletAppShell() {
  useEffect(() => {
    if ("serviceWorker" in navigator) {
      navigator.serviceWorker.register("/sw.js", { scope: "/" }).catch(() => {
        // Ignore registration errors on unsupported origins (e.g. plain HTTP LAN).
      });
    }

    let sentinel: WakeLockSentinelLike | null = null;
    let active = true;

    async function requestWakeLock() {
      const wakeLock = (
        navigator as Navigator & {
          wakeLock?: { request: (type: "screen") => Promise<WakeLockSentinelLike> };
        }
      ).wakeLock;

      if (!wakeLock || document.visibilityState !== "visible") return;
      try {
        const lock = await wakeLock.request("screen");
        if (!active) {
          await lock.release().catch(() => {});
          return;
        }
        sentinel = lock;
        lock.addEventListener?.("release", () => {
          if (sentinel === lock) sentinel = null;
        });
      } catch {
        // Browsers may deny wake lock in low-power mode or non-HTTPS contexts.
      }
    }

    function handleVisibilityChange() {
      if (document.visibilityState === "visible" && !sentinel) {
        void requestWakeLock();
      }
    }

    void requestWakeLock();
    document.addEventListener("visibilitychange", handleVisibilityChange);

    return () => {
      active = false;
      document.removeEventListener("visibilitychange", handleVisibilityChange);
      if (sentinel) {
        void sentinel.release().catch(() => {});
      }
    };
  }, []);

  return null;
}

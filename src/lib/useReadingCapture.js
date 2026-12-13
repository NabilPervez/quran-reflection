import { useEffect } from "react";
import { logRead } from "./db";
import { COUNT_MS } from "./readingLog";

/**
 * Counts time an ayah is on screen while the page is visible. The first write
 * happens once the view counts (4 s); the rest of the time is added when the
 * reader moves on, hides the app or leaves the screen.
 */
export function useReadingCapture(verseKey, ready) {
  useEffect(() => {
    if (!ready || !verseKey) return undefined;
    const visible = () => document.visibilityState === "visible";
    let since = visible() ? Date.now() : null;
    let acc = 0;
    let written = false;

    const pause = () => { if (since) { acc += Date.now() - since; since = null; } };
    const flush = () => {
      const dwellMs = acc + (since ? Date.now() - since : 0);
      if (!written && dwellMs < COUNT_MS) return;
      if (written && dwellMs < 500) return;
      logRead({ verseKey, dwellMs, newView: !written }).catch(() => {});
      written = true;
      acc = 0;
      if (since) since = Date.now();
    };
    const first = setTimeout(flush, COUNT_MS + 250);
    const onVis = () => { if (visible()) since = Date.now(); else { pause(); flush(); } };
    document.addEventListener("visibilitychange", onVis);
    window.addEventListener("pagehide", onVis);
    return () => {
      clearTimeout(first);
      document.removeEventListener("visibilitychange", onVis);
      window.removeEventListener("pagehide", onVis);
      pause();
      flush();
    };
  }, [verseKey, ready]);
}

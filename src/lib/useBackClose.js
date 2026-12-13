import { useEffect, useRef } from "react";

// ── D3 useBackClose, stack-aware ─────────────────────────────────────────────
// Every open layer (sheet, Contents, Settings, a non-Home tab) pushes one
// history entry tagged with its depth. Android/browser Back pops entries; we
// close every layer deeper than the entry we landed on. Closing a layer from
// the UI removes its own entry with history.back(); because the layer has
// already left the stack, that pop closes nothing else.
//
// Escape closes the top layer when that layer allows it.

const stack = [];
let pendingBacks = 0; // history.back() calls we made that haven't popped yet

function onPop(e) {
  const depth = Number(e.state?.qrLayer) || 0;
  if (pendingBacks > 0) {
    // Our own back. If a new layer opened in the same tick, its entry may have
    // been the one popped — put entries back for any layer still open.
    pendingBacks--;
    for (let i = depth + 1; i <= stack.length; i++) window.history.pushState({ ...(window.history.state || {}), qrLayer: i }, "");
    return;
  }
  while (stack.length > depth) {
    const top = stack.pop();
    top.popped = true;
    top.close();
  }
}

function onKey(e) {
  if (e.key !== "Escape" || !stack.length) return;
  if (stack[stack.length - 1].escape) window.history.back();
}

if (typeof window !== "undefined") {
  window.addEventListener("popstate", onPop);
  window.addEventListener("keydown", onKey);
}

export function useBackClose(open, onClose, { escape = true } = {}) {
  const closeRef = useRef(onClose);
  closeRef.current = onClose;

  useEffect(() => {
    if (!open) return undefined;
    const entry = { close: () => closeRef.current?.(), escape, popped: false };
    stack.push(entry);
    window.history.pushState({ ...(window.history.state || {}), qrLayer: stack.length }, "");
    return () => {
      const i = stack.indexOf(entry);
      if (i !== -1) stack.splice(i, 1);
      if (!entry.popped && window.history.state?.qrLayer) { pendingBacks++; window.history.back(); }
    };
  }, [open, escape]);
}

// For tests
export const _layerCount = () => stack.length;

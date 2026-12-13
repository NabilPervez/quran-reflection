import { useEffect, useRef } from "react";
import { createPortal } from "react-dom";
import { useBackClose } from "../lib/useBackClose";

const IcClose = () => (
  <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" aria-hidden="true"><path d="M6 6l12 12M18 6L6 18" /></svg>
);

/**
 * U1 bottom sheet: dialog semantics, focus in on open and back on close,
 * overlay tap closes, Android Back closes (D3). Mount it only while open.
 */
export default function Sheet({ title, eyebrow, onClose, children, footer, wide = false, initialFocus }) {
  const ref = useRef(null);
  useBackClose(true, onClose);

  useEffect(() => {
    const previous = document.activeElement;
    const target = initialFocus?.current ?? ref.current;
    target?.focus?.({ preventScroll: true });
    const prevOverflow = document.body.style.overflow;
    document.body.style.overflow = "hidden";
    return () => {
      document.body.style.overflow = prevOverflow;
      previous?.focus?.({ preventScroll: true });
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  return createPortal(
    <div className="v2-overlay" onClick={onClose}>
      <div
        className={`v2-sheet${wide ? " wide" : ""}`}
        role="dialog"
        aria-modal="true"
        aria-label={title}
        tabIndex={-1}
        ref={ref}
        onClick={(e) => e.stopPropagation()}
      >
        <div className="v2-sheet-head">
          <div style={{ minWidth: 0 }}>
            {eyebrow && <p className="v2-eyebrow">{eyebrow}</p>}
            <h2 className="v2-sheet-title">{title}</h2>
          </div>
          <button type="button" className="v2-icon-btn" onClick={onClose} aria-label="Close"><IcClose /></button>
        </div>
        <div className="v2-sheet-body">{children}</div>
        {footer && <div className="v2-sheet-foot">{footer}</div>}
      </div>
    </div>,
    document.body,
  );
}

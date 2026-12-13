import { useEffect, useRef } from "react";
import { createPortal } from "react-dom";
import { useBackClose } from "../lib/useBackClose";

export default function ConfirmModal({ message, onConfirm, onCancel, confirmLabel = "Confirm", danger = false }) {
  useBackClose(true, onCancel);
  const cancelRef = useRef(null);
  useEffect(() => { cancelRef.current?.focus(); }, []);
  return createPortal(
    <div className="v2-overlay center" onClick={onCancel}>
      <div className="v2-dialog" role="alertdialog" aria-modal="true" aria-label={message} onClick={(e) => e.stopPropagation()}>
        <p style={{ color: "var(--on-surface)", font: "400 15px/1.7 'Outfit', sans-serif", margin: "0 0 24px" }}>{message}</p>
        <div style={{ display: "flex", gap: 10, justifyContent: "flex-end", flexWrap: "wrap" }}>
          <button id="modal-cancel" ref={cancelRef} className="v2-btn ghost" onClick={onCancel}>Cancel</button>
          <button id="modal-confirm" className={`v2-btn${danger ? " danger" : ""}`} onClick={onConfirm}>{confirmLabel}</button>
        </div>
      </div>
    </div>,
    document.body,
  );
}

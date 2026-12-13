import { useEffect, useRef } from "react";

export default function Toast({ message, type = "success", onDone }) {
  // Keep the timer stable even when the parent re-renders with a new callback
  const doneRef = useRef(onDone);
  doneRef.current = onDone;
  useEffect(() => {
    const t = setTimeout(() => doneRef.current?.(), 3200);
    return () => clearTimeout(t);
  }, []);
  return (
    <div className={`v2-toast${type === "error" ? " error" : ""}`} role="status" aria-live="polite">
      {message}
    </div>
  );
}

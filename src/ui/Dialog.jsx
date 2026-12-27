import { useEffect, useLayoutEffect, useRef } from "react";

/** A native modal dialog that exists only while it is open. */
export default function Dialog({ onClose, className, labelledBy, children }) {
  const ref = useRef(null);
  const close = useRef(onClose);
  close.current = onClose;
  useLayoutEffect(() => {
    const el = ref.current;
    if (!el.open) el.showModal();
    el.scrollTop = 0;
    return () => {
      if (el.open) el.close();
    };
  }, []);
  useEffect(() => {
    const el = ref.current;
    const cancel = (e) => {
      e.preventDefault();
      close.current();
    };
    const outside = (e) => {
      if (e.target === el) close.current();
    };
    el.addEventListener("cancel", cancel);
    el.addEventListener("click", outside);
    return () => {
      el.removeEventListener("cancel", cancel);
      el.removeEventListener("click", outside);
    };
  }, []);
  return (
    <dialog ref={ref} className={className} aria-labelledby={labelledBy}>
      {children}
    </dialog>
  );
}

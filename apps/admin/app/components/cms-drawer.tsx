"use client";

import { useEffect, useRef, type ReactNode } from "react";
import { X } from "lucide-react";

export function CmsDrawer({
  eyebrow,
  title,
  onClose,
  children,
}: {
  eyebrow?: string;
  title: string;
  onClose: () => void;
  children: ReactNode;
}) {
  const closeButtonRef = useRef<HTMLButtonElement>(null);
  const onCloseRef = useRef(onClose);

  useEffect(() => {
    onCloseRef.current = onClose;
  }, [onClose]);

  useEffect(() => {
    const previousFocus = document.activeElement instanceof HTMLElement ? document.activeElement : null;
    const previousOverflow = document.body.style.overflow;
    const closeOnEscape = (event: KeyboardEvent) => {
      if (event.key === "Escape") onCloseRef.current();
    };

    document.body.style.overflow = "hidden";
    window.addEventListener("keydown", closeOnEscape);
    closeButtonRef.current?.focus();
    return () => {
      window.removeEventListener("keydown", closeOnEscape);
      document.body.style.overflow = previousOverflow;
      previousFocus?.focus();
    };
  }, []);

  return (
    <>
      <button
        type="button"
        className="cmsDrawerBackdrop"
        aria-label={`Close ${title}`}
        onClick={onClose}
      />
      <aside className="cmsDrawerPanel" role="dialog" aria-modal="true" aria-labelledby="cms-drawer-title">
        <header className="cmsDrawerHeader">
          <div>
            {eyebrow && <p className="cmsEyebrow">{eyebrow}</p>}
            <h2 id="cms-drawer-title">{title}</h2>
          </div>
          <button
            ref={closeButtonRef}
            type="button"
            className="cmsIconButton"
            aria-label={`Close ${title}`}
            onClick={onClose}
          ><X size={18} aria-hidden="true" /></button>
        </header>
        <div className="cmsDrawerContent">{children}</div>
      </aside>
    </>
  );
}

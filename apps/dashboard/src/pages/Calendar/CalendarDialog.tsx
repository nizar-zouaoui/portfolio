import { ReactNode, useEffect, useId, useRef } from "react";

import Icons from "@nizar-repo/ui/src/components/Icons";

const FOCUSABLE =
  'a[href], button:not([disabled]), input:not([disabled]), select:not([disabled]), textarea:not([disabled]), [tabindex]:not([tabindex="-1"])';

/**
 * A modal dialog of the Calendar page: a heading, a Close button, the
 * content. Focus moves into it when it opens (to the element marked
 * `data-autofocus`, else the first one that takes focus), stays in it (Tab
 * and Shift+Tab cycle), Escape or Close closes it, and focus goes back to
 * what had it before (the block or button that opened it).
 */
const CalendarDialog = ({
  title,
  onClose,
  children,
}: {
  title: string;
  onClose: () => void;
  children: ReactNode;
}) => {
  const titleId = useId();
  const panel = useRef<HTMLDivElement>(null);

  useEffect(() => {
    const opener = document.activeElement as HTMLElement | null;
    const first =
      panel.current?.querySelector<HTMLElement>("[data-autofocus]") ??
      panel.current?.querySelector<HTMLElement>(FOCUSABLE);
    (first ?? panel.current)?.focus();
    return () => {
      if (opener && document.contains(opener)) opener.focus();
    };
  }, []);

  useEffect(() => {
    const onKeyDown = (event: KeyboardEvent) => {
      if (event.key === "Escape") {
        event.stopPropagation();
        onClose();
        return;
      }
      if (event.key !== "Tab" || !panel.current) return;
      const focusable = [
        ...panel.current.querySelectorAll<HTMLElement>(FOCUSABLE),
      ];
      if (focusable.length === 0) return;
      const first = focusable[0];
      const last = focusable[focusable.length - 1];
      const inside = panel.current.contains(document.activeElement);
      if (event.shiftKey && (document.activeElement === first || !inside)) {
        event.preventDefault();
        last.focus();
      } else if (
        !event.shiftKey &&
        (document.activeElement === last || !inside)
      ) {
        event.preventDefault();
        first.focus();
      }
    };
    document.addEventListener("keydown", onKeyDown);
    return () => document.removeEventListener("keydown", onKeyDown);
  }, [onClose]);

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/40 p-4">
      <div
        ref={panel}
        role="dialog"
        aria-modal="true"
        aria-labelledby={titleId}
        tabIndex={-1}
        className="unified-card w-full max-w-md max-h-[90vh] overflow-y-auto p-6 space-y-4 text-gray-900 dark:text-white"
      >
        <div className="flex items-start justify-between gap-4">
          <h2 id={titleId} className="section-title">
            {title}
          </h2>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close"
            className="rounded-lg p-1 text-gray-500 hover:bg-neutral-100 dark:text-gray-300 dark:hover:bg-neutral-700 focus:outline-hidden focus:ring-2 focus:ring-primary-500"
          >
            <Icons.XCircle className="w-5 h-5" />
          </button>
        </div>
        {children}
      </div>
    </div>
  );
};

export default CalendarDialog;

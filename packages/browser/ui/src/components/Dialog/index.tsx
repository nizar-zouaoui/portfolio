import { ReactNode, useEffect, useId, useRef } from "react";

import IconButton from "../IconButton";
import Icons from "../Icons";

const FOCUSABLE =
  'a[href], button:not([disabled]), input:not([disabled]), select:not([disabled]), textarea:not([disabled]), [tabindex]:not([tabindex="-1"])';

/**
 * The open dialogs, innermost last. Only the innermost one answers Escape and
 * keeps Tab inside itself, so a confirmation opened from a dialog closes on
 * its own.
 */
const openDialogs: symbol[] = [];

const WIDTHS = {
  md: "max-w-md",
  lg: "max-w-2xl",
} as const;

export type DialogProps = {
  /** The heading of the dialog and its accessible name. */
  title: string;
  /** Escape, the Close button and (for a confirmation) Cancel call it. */
  onClose: () => void;
  children: ReactNode;
  /** "alertdialog" for a question that needs an answer (ConfirmDialog). */
  role?: "dialog" | "alertdialog";
  /** The id of the text that describes the dialog (its question). */
  describedBy?: string;
  /** md (default, 28rem) or lg (42rem). */
  width?: keyof typeof WIDTHS;
  /** The Close (x) button in the corner; a confirmation has Cancel instead. */
  closeButton?: boolean;
};

/**
 * The one modal dialog of both apps: an overlay, a card with the title as a
 * heading, an optional Close button and the content. Focus moves into it when
 * it opens (to the element marked `data-autofocus`, else the first one that
 * takes focus), stays in it (Tab and Shift+Tab cycle), Escape or Close closes
 * it, and focus goes back to what had it before (the control that opened it).
 */
const Dialog = ({
  title,
  onClose,
  children,
  role = "dialog",
  describedBy,
  width = "md",
  closeButton = true,
}: DialogProps) => {
  const titleId = useId();
  const panel = useRef<HTMLDivElement>(null);
  const close = useRef(onClose);
  useEffect(() => {
    close.current = onClose;
  }, [onClose]);

  useEffect(() => {
    const self = Symbol("dialog");
    openDialogs.push(self);
    const opener = document.activeElement as HTMLElement | null;
    const first =
      panel.current?.querySelector<HTMLElement>("[data-autofocus]") ??
      panel.current?.querySelector<HTMLElement>(FOCUSABLE);
    (first ?? panel.current)?.focus();

    const onKeyDown = (event: KeyboardEvent) => {
      if (openDialogs[openDialogs.length - 1] !== self) return;
      if (event.key === "Escape") {
        event.stopPropagation();
        close.current();
        return;
      }
      if (event.key !== "Tab" || !panel.current) return;
      const focusable = [
        ...panel.current.querySelectorAll<HTMLElement>(FOCUSABLE),
      ];
      if (focusable.length === 0) {
        event.preventDefault();
        return;
      }
      const firstItem = focusable[0];
      const last = focusable[focusable.length - 1];
      const inside = panel.current.contains(document.activeElement);
      if (event.shiftKey && (document.activeElement === firstItem || !inside)) {
        event.preventDefault();
        last.focus();
      } else if (
        !event.shiftKey &&
        (document.activeElement === last || !inside)
      ) {
        event.preventDefault();
        firstItem.focus();
      }
    };
    document.addEventListener("keydown", onKeyDown);
    return () => {
      document.removeEventListener("keydown", onKeyDown);
      const index = openDialogs.indexOf(self);
      if (index >= 0) openDialogs.splice(index, 1);
      if (opener && document.contains(opener)) opener.focus();
    };
  }, []);

  return (
    <div className="dialog-backdrop">
      <div
        ref={panel}
        role={role}
        aria-modal="true"
        aria-labelledby={titleId}
        aria-describedby={describedBy}
        tabIndex={-1}
        className={`dialog-panel ${WIDTHS[width]}`}
      >
        <div className="flex items-start justify-between gap-4">
          <h2 id={titleId} className="section-title">
            {title}
          </h2>
          {closeButton && (
            <IconButton label="Close" onClick={onClose}>
              <Icons.Close size="md" />
            </IconButton>
          )}
        </div>
        {children}
      </div>
    </div>
  );
};

export default Dialog;

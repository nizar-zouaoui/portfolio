"use client";

import React, { ReactNode, useEffect, useId, useRef } from "react";

import Icon, { type IconName } from "../Icon";
import IconButton from "../IconButton";
import { cx } from "../../utils/classNames";

const FOCUSABLE =
  'a[href], button:not([disabled]), input:not([disabled]), select:not([disabled]), textarea:not([disabled]), [tabindex]:not([tabindex="-1"])';

/**
 * The open dialogs, innermost last. Only the innermost one answers Escape and
 * keeps Tab inside itself, so a confirmation opened from a dialog closes on
 * its own.
 */
const openDialogs: symbol[] = [];

export type DialogSize = "md" | "sm";

export type DialogProps = Omit<React.HTMLAttributes<HTMLDivElement>, "title" | "role"> & {
  /** The task in the product's words ("New appointment"): the `h2` and the dialog's name. */
  title: ReactNode;
  /** Escape, the Close button and (for a confirmation) Cancel call it. */
  onClose: () => void;
  /** The body (`dn-dialog__body`): fields, `DialogMeta`, `DialogTerms`. */
  children?: ReactNode;
  /** The actions row (`dn-dialog__footer`): "Cancel" then the main action, last. */
  footer?: ReactNode;
  /** "alertdialog" for a question that needs an answer (ConfirmDialog). */
  role?: "dialog" | "alertdialog";
  /** The id of the text that describes the dialog (its question). */
  describedBy?: string;
  /** md 480 (default: forms, details) or sm 448 (questions). */
  size?: DialogSize;
  /** @deprecated Use `size`: "md" and "lg" are both the 480px panel now (use a page for anything wider). */
  width?: "md" | "lg";
  /** The Close (x) button in the corner; a confirmation has Cancel instead. */
  closeButton?: boolean;
  /** A save is running: Escape and Close do nothing until it ends. */
  busy?: boolean;
  /** Drawn in the page (`dn-dialog-scrim--inline`): for documentation only. */
  inline?: boolean;
  /** Classes of the panel (`dn-dialog`). */
  className?: string;
  /** Classes of the scrim (`dn-dialog-scrim`). */
  scrimClassName?: string;
  /** Classes of the Close button (`is-focus` to draw its focus). */
  closeClassName?: string;
  /** Draws the head in place of the header (ConfirmDialog): put `titleId` on the title. */
  renderHead?: (titleId: string) => ReactNode;
  /** The element that gets the focus on open (else `data-autofocus`, else the first focusable one). */
  initialFocus?: React.RefObject<HTMLElement | null>;
  /** Leaves out the body wrapper (ConfirmDialog puts its message in place of it). */
  bare?: boolean;
};

/**
 * The one modal of both apps (`dn-dialog`): a scrim over the page and a panel
 * with the title, an optional Close button, the body and the footer. Focus
 * moves into it when it opens (to the element marked `data-autofocus`, else
 * the first one that takes focus), stays in it (Tab and Shift+Tab cycle),
 * Escape or Close closes it, and focus goes back to what had it before (the
 * control that opened it).
 */
const Dialog = ({
  title,
  onClose,
  children,
  footer,
  role = "dialog",
  describedBy,
  size = "md",
  width,
  closeButton = true,
  busy = false,
  inline = false,
  className,
  scrimClassName,
  closeClassName,
  renderHead,
  initialFocus,
  bare = false,
  ...rest
}: DialogProps) => {
  const titleId = useId();
  const panel = useRef<HTMLDivElement>(null);
  const close = useRef(onClose);
  const working = useRef(busy);
  // Read once, when the dialog opens.
  const initialFocusRef = useRef(initialFocus);
  useEffect(() => {
    close.current = onClose;
    working.current = busy;
  }, [onClose, busy]);

  useEffect(() => {
    const self = Symbol("dialog");
    openDialogs.push(self);
    const opener = document.activeElement instanceof HTMLElement ? document.activeElement : null;
    const first =
      initialFocusRef.current?.current ??
      panel.current?.querySelector<HTMLElement>("[data-autofocus]") ??
      panel.current?.querySelector<HTMLElement>(FOCUSABLE);
    if (first) first.focus();
    else if (panel.current) {
      // Nothing to focus inside: the panel itself takes the focus.
      panel.current.tabIndex = -1;
      panel.current.focus();
    }

    const onKeyDown = (event: KeyboardEvent) => {
      if (openDialogs[openDialogs.length - 1] !== self) return;
      if (event.key === "Escape") {
        event.stopPropagation();
        if (!working.current) close.current();
        return;
      }
      if (event.key !== "Tab" || !panel.current) return;
      const focusable = [...panel.current.querySelectorAll<HTMLElement>(FOCUSABLE)];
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
      } else if (!event.shiftKey && (document.activeElement === last || !inside)) {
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
    <div className={cx("dn-dialog-scrim", inline && "dn-dialog-scrim--inline", scrimClassName)}>
      <div
        ref={panel}
        role={role}
        aria-modal="true"
        aria-labelledby={titleId}
        aria-describedby={describedBy}
        className={cx("dn-dialog", `dn-dialog--${width === undefined ? size : "md"}`, className)}
        {...rest}
      >
        {renderHead ? renderHead(titleId) : (
          <header className="dn-dialog__header">
            <h2 className="dn-dialog__title" id={titleId}>
              {title}
            </h2>
            {closeButton && (
              <IconButton
                label="Close"
                icon="x"
                className={cx("dn-dialog__close", closeClassName)}
                onClick={() => {
                  if (!busy) onClose();
                }}
              />
            )}
          </header>
        )}
        {bare ? children : children !== undefined && children !== null && <div className="dn-dialog__body">{children}</div>}
        {footer && <div className="dn-dialog__footer">{footer}</div>}
      </div>
    </div>
  );
};

/** A context line under the title with a small icon ("Thu 17 Dec 2026 at 10:30"). */
export const DialogMeta = ({
  icon = "calendar",
  className,
  children,
  ...rest
}: React.HTMLAttributes<HTMLParagraphElement> & { icon?: IconName }) => (
  <p className={cx("dn-dialog__meta", className)} {...rest}>
    <Icon name={icon} />
    {children}
  </p>
);

/** Read-only details, terms over values (`dn-dialog__terms`): DialogItems. */
export const DialogTerms = ({ className, children, ...rest }: React.HTMLAttributes<HTMLDListElement>) => (
  <dl className={cx("dn-dialog__terms", className)} {...rest}>
    {children}
  </dl>
);

/** One term over its value; `wide` spans both columns. */
export const DialogItem = ({
  term,
  wide = false,
  className,
  children,
  ...rest
}: React.HTMLAttributes<HTMLDivElement> & { term: ReactNode; wide?: boolean }) => (
  <div className={cx("dn-dialog__item", wide && "dn-dialog__item--wide", className)} {...rest}>
    <dt className="dn-dialog__term">{term}</dt>
    <dd className="dn-dialog__value">{children}</dd>
  </div>
);

export default Dialog;

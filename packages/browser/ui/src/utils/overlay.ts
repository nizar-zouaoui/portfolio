"use client";

import { type RefObject, useCallback, useEffect, useRef, useState } from "react";

/**
 * An open state that is either the component's own (`defaultOpen`) or held
 * by the caller (`open` with `onOpenChange`).
 */
export const useOpenState = ({
  open,
  defaultOpen = false,
  onOpenChange,
}: {
  open?: boolean;
  defaultOpen?: boolean;
  onOpenChange?: (open: boolean) => void;
}) => {
  const [own, setOwn] = useState(defaultOpen);
  const controlled = open !== undefined;
  const value = controlled ? open : own;
  const setOpen = useCallback(
    (next: boolean) => {
      if (!controlled) setOwn(next);
      onOpenChange?.(next);
    },
    [controlled, onOpenChange],
  );
  return [value, setOpen] as const;
};

/**
 * Closes an open menu or sheet on Escape and on a press outside `inside`.
 * Escape also puts the focus back on `returnTo` (the trigger).
 */
export const useDismiss = ({
  open,
  onClose,
  inside,
  returnTo,
}: {
  open: boolean;
  onClose: () => void;
  inside: RefObject<HTMLElement | null>;
  returnTo?: RefObject<HTMLElement | null>;
}) => {
  useEffect(() => {
    if (!open) return;
    const onPointer = (event: MouseEvent | TouchEvent) => {
      const target = event.target;
      if (target instanceof Node && inside.current?.contains(target)) return;
      onClose();
    };
    const onKey = (event: KeyboardEvent) => {
      if (event.key !== "Escape") return;
      onClose();
      returnTo?.current?.focus();
    };
    document.addEventListener("mousedown", onPointer);
    document.addEventListener("touchstart", onPointer);
    document.addEventListener("keydown", onKey);
    return () => {
      document.removeEventListener("mousedown", onPointer);
      document.removeEventListener("touchstart", onPointer);
      document.removeEventListener("keydown", onKey);
    };
  }, [open, onClose, inside, returnTo]);
};

/** Stops the page behind an open sheet or drawer from scrolling. */
export const useScrollLock = (active: boolean) => {
  useEffect(() => {
    if (!active) return;
    const { style } = document.body;
    const before = style.overflow;
    style.overflow = "hidden";
    return () => {
      style.overflow = before;
    };
  }, [active]);
};

const FOCUSABLE =
  'a[href], button:not([disabled]), input:not([disabled]), select:not([disabled]), textarea:not([disabled]), [tabindex]:not([tabindex="-1"])';

/** The elements of `container` that take the keyboard focus, in order. */
export const focusableIn = (container: HTMLElement | null) =>
  container ? [...container.querySelectorAll<HTMLElement>(FOCUSABLE)] : [];

/**
 * While `active`: moves the focus to the first control of `container` (or
 * `initial`), keeps Tab inside it, and on closing gives the focus back to
 * the element that had it before (the button that opened it).
 */
export const useFocusTrap = (
  active: boolean,
  container: RefObject<HTMLElement | null>,
  initial?: RefObject<HTMLElement | null>,
) => {
  const before = useRef<HTMLElement | null>(null);
  useEffect(() => {
    if (!active) return;
    before.current = document.activeElement instanceof HTMLElement ? document.activeElement : null;
    (initial?.current ?? focusableIn(container.current)[0])?.focus();
    const onKey = (event: KeyboardEvent) => {
      if (event.key !== "Tab") return;
      const items = focusableIn(container.current);
      if (items.length === 0) return;
      const first = items[0];
      const last = items[items.length - 1];
      if (event.shiftKey && document.activeElement === first) {
        event.preventDefault();
        last.focus();
      } else if (!event.shiftKey && document.activeElement === last) {
        event.preventDefault();
        first.focus();
      }
    };
    document.addEventListener("keydown", onKey);
    return () => {
      document.removeEventListener("keydown", onKey);
      const back = before.current;
      if (back && back.isConnected) back.focus();
    };
  }, [active, container, initial]);
};

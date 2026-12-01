import React, { useEffect, useId, useRef, useState } from "react";

import Button from "../Button";
import Icons from "../Icons";

export interface IUserMenu {
  username: string;
  email?: string;
  onLogout: () => void;
  /** While a sign-out is on its way. */
  loggingOut?: boolean;
}

/**
 * The signed-in account's menu in both navbars: a button with the user icon
 * and the username (cut with an ellipsis only when it does not fit), and a
 * panel with the full username, the address and "Sign out". The panel is
 * `min(20rem, 100vw - 2rem)` wide, wraps long addresses, sits above notices
 * and the page, and closes on Escape and on a click outside.
 */
const UserMenu: React.FC<IUserMenu> = ({
  username,
  email,
  onLogout,
  loggingOut = false,
}) => {
  const [open, setOpen] = useState(false);
  const rootRef = useRef<HTMLDivElement>(null);
  const buttonRef = useRef<HTMLButtonElement>(null);
  const panelId = useId();

  useEffect(() => {
    if (!open) return;
    const onPointer = (event: MouseEvent | TouchEvent) => {
      if (!rootRef.current?.contains(event.target as Node)) setOpen(false);
    };
    const onKey = (event: KeyboardEvent) => {
      if (event.key === "Escape") {
        setOpen(false);
        buttonRef.current?.focus();
      }
    };
    document.addEventListener("mousedown", onPointer);
    document.addEventListener("touchstart", onPointer);
    document.addEventListener("keydown", onKey);
    return () => {
      document.removeEventListener("mousedown", onPointer);
      document.removeEventListener("touchstart", onPointer);
      document.removeEventListener("keydown", onKey);
    };
  }, [open]);

  return (
    <div ref={rootRef} className="relative">
      <button
        ref={buttonRef}
        type="button"
        onClick={() => setOpen((wasOpen) => !wasOpen)}
        aria-expanded={open}
        aria-controls={panelId}
        title={username}
        className="nav-control flex max-w-[9rem] items-center gap-2 sm:max-w-[16rem]"
      >
        <Icons.User size="lg" className="shrink-0" />
        <span className="min-w-0 truncate">{username}</span>
      </button>

      {open && (
        <div
          id={panelId}
          // Phones: across the window under the bar (the bar is the
          // containing block: its backdrop filter), so it never runs off the left.
          className="absolute right-0 rounded-xl border border-neutral-200 bg-white dark:border-neutral-700 dark:bg-neutral-800 top-full z-70 mt-2 w-[min(20rem,calc(100vw-2rem))] p-4 shadow-lg max-sm:fixed max-sm:inset-x-4 max-sm:top-16 max-sm:w-auto"
        >
          <p className="font-semibold text-neutral-900 wrap-anywhere dark:text-neutral-100">
            {username}
          </p>
          {email && (
            <p className="mt-1 text-sm text-neutral-600 wrap-anywhere dark:text-neutral-300">
              {email}
            </p>
          )}
          <hr className="my-3 border-neutral-200 dark:border-neutral-700" />
          <Button
            className="w-full"
            disabled={loggingOut}
            loading={loggingOut}
            onClick={() => {
              setOpen(false);
              onLogout();
            }}
          >
            Sign out
          </Button>
        </div>
      )}
    </div>
  );
};

export default UserMenu;

"use client";

import React, { useEffect, useId, useRef, useState } from "react";

import Button from "../../components/Button";
import Icons from "../../components/Icons";

/** What an app puts on the router link of a menu item. */
export interface IUserMenuLinkProps {
  className: string;
  /** Closes the menu: the link calls it when followed. */
  onClick: () => void;
}

const USER_MENU_ITEM_CLASS = "nav-menu-item";

export interface IUserMenuItem {
  key: string;
  /**
   * The item as the app's own router link (each app has its own `Link`),
   * e.g. `(props) => <Link href="/profile" {...props}>Profile</Link>`.
   */
  render: (props: IUserMenuLinkProps) => React.ReactNode;
}

export interface IUserMenu {
  username: string;
  email?: string;
  /** Links before "Sign out", in order; following one closes the menu. */
  items?: IUserMenuItem[];
  onLogout: () => void;
  /** While a sign-out is on its way. */
  loggingOut?: boolean;
}

/**
 * The signed-in account's menu in both navbars: a button with the user icon
 * and the username (cut with an ellipsis only when it does not fit), and a
 * panel with the full username, the address, the app's links (`items`, real
 * links in a list, each reachable with Tab) and "Sign out". It is a plain
 * disclosure (`aria-expanded`, `aria-controls`). Following a link closes it;
 * Escape closes it and returns focus to the button. The panel is
 * `min(20rem, 100vw - 2rem)` wide, wraps long addresses, sits above notices
 * and the page, and closes on Escape and on a click outside.
 */
/** @deprecated The old account menu of both apps. Use AccountMenu (patient site) or UserMenu (dashboard). Exported as LegacyUserMenu. */
const UserMenu: React.FC<IUserMenu> = ({
  username,
  email,
  items = [],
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
          {items.length > 0 && (
            <>
              <ul className="mb-3 flex flex-col gap-1">
                {items.map(({ key, render }) => (
                  <li key={key}>
                    {render({
                      className: USER_MENU_ITEM_CLASS,
                      onClick: () => setOpen(false),
                    })}
                  </li>
                ))}
              </ul>
              <hr className="mb-3 border-neutral-200 dark:border-neutral-700" />
            </>
          )}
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

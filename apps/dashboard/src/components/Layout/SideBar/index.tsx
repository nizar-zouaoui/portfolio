import React, { useEffect, useRef } from "react";
import { Link, useLocation } from "react-router";

import { LinkProp } from "../NavBarLinks";

export const SIDEBAR_ID = "dashboard-sidebar";

interface ISideBar {
  links: LinkProp[];
  /** Below the `md` breakpoint the sidebar is a drawer: open or closed. */
  open: boolean;
  onClose: () => void;
}

/**
 * The clinic menu. From `md` up it is a fixed-width column beside the page;
 * below `md` it is a drawer over the page, opened by the navbar's menu
 * button, closed by Escape, a click outside or following a link.
 */
const SideBar: React.FC<ISideBar> = React.memo(({ links, open, onClose }) => {
  const location = useLocation();
  const currentPath = location.pathname;
  const navRef = useRef<HTMLElement>(null);

  // Following a link closes the drawer.
  const lastPath = useRef(currentPath);
  useEffect(() => {
    if (lastPath.current !== currentPath) {
      lastPath.current = currentPath;
      onClose();
    }
  }, [currentPath, onClose]);

  // Open drawer: focus its first link, and Escape closes it.
  useEffect(() => {
    if (!open) return;
    navRef.current?.querySelector<HTMLElement>("a")?.focus();
    const onKey = (event: KeyboardEvent) => {
      if (event.key === "Escape") onClose();
    };
    document.addEventListener("keydown", onKey);
    return () => document.removeEventListener("keydown", onKey);
  }, [open, onClose]);

  return (
    <>
      {open && (
        <div
          aria-hidden="true"
          data-testid="sidebar-backdrop"
          className="fixed inset-0 z-55 bg-black/40 md:hidden"
          onClick={onClose}
        />
      )}
      <aside
        id={SIDEBAR_ID}
        aria-label="Clinic menu"
        className={`w-64 shrink-0 md:block ${
          open
            ? "fixed inset-y-0 left-0 z-60 block overflow-y-auto shadow-xl md:static md:z-auto md:shadow-none md:overflow-visible"
            : "hidden"
        }`}
      >
        <div className="unified-sidebar min-h-full">
          <div className="flex items-center justify-start h-16 px-6 border-b border-neutral-200 dark:border-neutral-700">
            <p className="text-neutral-900 dark:text-white text-xl font-bold">
              Dashboard
            </p>
          </div>
          <div className="p-4 grow">
            <nav ref={navRef} className="space-y-2">
              {links.map(({ pageName, path, icon }) => {
                const isActive = currentPath === path;
                return (
                  <Link
                    key={path}
                    to={path}
                    aria-current={isActive ? "page" : undefined}
                    className={`
                  group flex items-center gap-3 px-4 py-3 rounded-lg text-sm font-medium transition-colors duration-200
                  focus:outline-hidden focus-visible:ring-2 focus-visible:ring-primary-500
                  ${
                    isActive
                      ? "bg-primary-500 text-white shadow-xs"
                      : "text-neutral-700 dark:text-neutral-300 hover:bg-neutral-100 dark:hover:bg-neutral-700 hover:text-neutral-900 dark:hover:text-white"
                  }
                `}
                  >
                    <span
                      className={`shrink-0 ${isActive ? "text-white" : "text-neutral-500 dark:text-neutral-400 group-hover:text-neutral-700 dark:group-hover:text-neutral-300"}`}
                    >
                      {icon}
                    </span>
                    <span className="truncate">{pageName}</span>
                  </Link>
                );
              })}
            </nav>
          </div>
        </div>
      </aside>
    </>
  );
});

SideBar.displayName = "SideBar";

export default SideBar;

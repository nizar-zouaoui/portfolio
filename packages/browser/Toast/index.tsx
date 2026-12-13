"use client";

import React from "react";

// The shared icon set of the ui package (a file of it, not a package import:
// this package does not depend on the ui package).
import Icon, { type IconName } from "@nizar-repo/ui/src/components/Icon";

import useToast from "./useToast";

export type ToastType = "success" | "error" | "warning" | "info";

export interface IToast {
  id: string;
  /** The title: a few words ("Appointment cancelled"), or a node shown as given. */
  message: string | React.ReactNode;
  type: ToastType;
  /**
   * How long it stays, in ms. Never shorter than the tone's minimum (see
   * `toastTime`): 4 s for success and info, 8 s for errors and warnings.
   */
  timer?: number;
  /** One line of help, only when there is a next step ("Wait a moment and try again."). */
  text?: React.ReactNode;
  /** Stays until it is closed: no timer and no timer line. */
  persistent?: boolean;
  /** The Close button (default true). A persistent toast always has it. */
  closable?: boolean;
  /** @deprecated Every toast has one size (380 wide, full width on a phone). */
  size?: "sm" | "md" | "lg";
  /** @deprecated The stack sits bottom right (full width at the bottom on a phone). */
  position?: "top-right" | "top-left" | "bottom-right" | "bottom-left";
}

/** The shortest time a toast of each tone stays: errors and warnings get more time to be read. */
export const MIN_TOAST_MS: Record<ToastType, number> = {
  success: 4000,
  info: 4000,
  warning: 8000,
  error: 8000,
};

/** How long a toast stays: its timer, but never less than its tone's minimum. */
export const toastTime = ({ type, timer }: Pick<IToast, "type" | "timer">) =>
  Math.max(timer ?? 0, MIN_TOAST_MS[type]);

const ICONS: Record<ToastType, IconName> = {
  success: "check-circle",
  info: "info",
  warning: "alert",
  error: "x-circle",
};

export type ToastViewProps = Omit<React.HTMLAttributes<HTMLDivElement>, "title" | "role"> & {
  type: ToastType;
  message: React.ReactNode;
  text?: React.ReactNode;
  /** Close button; called when it is pressed. Left out: no Close button. */
  onClose?: () => void;
  /** The timer line: `run` shrinks it over `time` ms; `false` (persistent) leaves it out; static otherwise. */
  timer?: "run" | "static" | false;
  /** The time of the running line, in ms. */
  time?: number;
  /** Classes of the Close button (`is-hover`, `is-pressed`). */
  closeClassName?: string;
};

/**
 * One toast (`dn-toast`): the tone icon in a soft disc, the title and an
 * optional line of help, the Close button and the timer line. Errors and
 * warnings are alerts (`role="alert"`), success and info are status messages.
 */
export const ToastView = ({
  type,
  message,
  text,
  onClose,
  timer = "static",
  time,
  closeClassName,
  className,
  style,
  ...rest
}: ToastViewProps) => (
  <div
    className={["dn-toast", `dn-toast--${type}`, className].filter(Boolean).join(" ")}
    // Errors and warnings interrupt (role alert is assertive); the rest wait
    // for a pause (role status is polite). No aria-live: the role sets it.
    role={type === "error" || type === "warning" ? "alert" : "status"}
    style={
      timer === "run" && time !== undefined
        ? // The running line's time, read by the stylesheet's animation.
          ({ ...style, "--dn-toast-time": `${time}ms` } as React.CSSProperties)
        : style
    }
    {...rest}
  >
    <span className="dn-toast__icon" aria-hidden="true">
      <Icon name={ICONS[type]} />
    </span>
    <div className="dn-toast__body">
      {typeof message === "string" ? <p className="dn-toast__title">{message}</p> : <div className="dn-toast__title">{message}</div>}
      {text !== undefined && text !== null && text !== "" && <p className="dn-toast__text">{text}</p>}
    </div>
    {onClose && (
      <button type="button" className={["dn-toast__close", closeClassName].filter(Boolean).join(" ")} aria-label="Close" onClick={onClose}>
        {/* The preview names the default size on this icon (`dn-icon--md`). */}
        <Icon name="x" className="dn-icon--md" />
      </button>
    )}
    {timer && (
      <span className="dn-toast__timer" aria-hidden="true">
        <span className={timer === "run" ? "dn-toast__bar dn-toast__bar--run" : "dn-toast__bar"}></span>
      </span>
    )}
  </div>
);

/** A toast of the stack: closes itself after its time (unless persistent) or with its Close button. */
const Toast: React.FC<IToast> = ({ id, message, text, timer, type, closable = true, persistent = false }) => {
  const time = toastTime({ type, timer });
  const { handleRemove } = useToast({ id, timer: persistent ? undefined : time });
  return (
    <ToastView
      type={type}
      message={message}
      text={text}
      onClose={closable || persistent ? handleRemove : undefined}
      timer={persistent ? false : "run"}
      time={time}
    />
  );
};

export default Toast;

export { type IToasts, default as Toasts } from "./Toasts";
export { default as useToast } from "./useToast";

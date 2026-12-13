"use client";

import {
  createContext,
  ReactNode,
  useCallback,
  useContext,
  useId,
  useRef,
  useState,
} from "react";

import Button from "../Button";
import Dialog from "../Dialog";
import Icon, { type IconName } from "../Icon";
import { cx } from "../../utils/classNames";

export type ConfirmOptions = {
  /** The question with a question mark, naming the thing ("Archive this patient?"). */
  title: string;
  /** What happens and what stays, in full sentences. Line breaks in a string are kept. */
  message: ReactNode;
  /** The action repeats the deed: "Archive", "Delete", "Suspend", "Cancel appointment". */
  confirmLabel: string;
  /** The safe answer (default "Cancel"), or what it keeps ("Keep it"). */
  cancelLabel?: string;
  /** A destructive action: red disc and button, focus starts on the safe answer. */
  destructive?: boolean;
  /** The disc's icon. Default: from the action (see `confirmIcon`). */
  icon?: IconName;
  /** An icon before the action's words (Archive shows `archive`). Default: none, except for Archive. */
  actionIcon?: IconName;
};

/**
 * The disc's icon for an action, as the guideline lists them: archive for
 * Archive, calendar for appointments, alert for Suspend, check-circle for
 * Approve; otherwise alert (destructive) or check-circle.
 */
export const confirmIcon = ({ confirmLabel, title, destructive }: Pick<ConfirmOptions, "confirmLabel" | "title" | "destructive">): IconName => {
  const words = `${confirmLabel} ${title}`.toLowerCase();
  if (/^archive/.test(confirmLabel.toLowerCase())) return "archive";
  if (words.includes("appointment")) return "calendar";
  if (/^(delete|remove)/.test(confirmLabel.toLowerCase())) return "trash";
  if (/^approve/.test(confirmLabel.toLowerCase())) return "check-circle";
  return destructive ? "alert" : "check-circle";
};

export type ConfirmDialogProps = ConfirmOptions & {
  onConfirm: () => void;
  onCancel: () => void;
  /** The action is running: spinner and `loadingLabel` ("Archiving..."); Escape waits. */
  loading?: boolean;
  loadingLabel?: ReactNode;
  /** Drawn in the page (documentation). */
  inline?: boolean;
  /** Classes of the panel, the safe button and the action (`is-focus` to draw focus). */
  className?: string;
  cancelClassName?: string;
  confirmClassName?: string;
};

/**
 * A question before an action (`dn-confirm` on the small Dialog panel): a
 * tone disc, the question, the message, the safe answer and the action named
 * after the deed, red when it destroys or hides something. Escape and the
 * safe answer say no. Focus starts on the safe answer for a destructive
 * action and on the action otherwise, and goes back to the opener.
 */
export const ConfirmDialog = ({
  title,
  message,
  confirmLabel,
  cancelLabel = "Cancel",
  destructive = false,
  icon,
  actionIcon,
  onConfirm,
  onCancel,
  loading = false,
  loadingLabel,
  inline,
  className,
  cancelClassName,
  confirmClassName,
}: ConfirmDialogProps) => {
  const messageId = useId();
  const safe = useRef<HTMLButtonElement>(null);
  const action = useRef<HTMLButtonElement>(null);
  const disc = icon ?? confirmIcon({ confirmLabel, title, destructive });
  const lead = actionIcon ?? (/^archive$/i.test(confirmLabel) ? "archive" : undefined);
  return (
    <Dialog
      role="alertdialog"
      title={title}
      size="sm"
      describedBy={messageId}
      onClose={onCancel}
      closeButton={false}
      busy={loading}
      inline={inline}
      bare
      initialFocus={destructive ? safe : action}
      className={cx("dn-confirm", destructive && "dn-confirm--destructive", className)}
      renderHead={(titleId) => (
        <div className="dn-confirm__head">
          <span className="dn-confirm__disc" aria-hidden="true">
            <Icon name={disc} />
          </span>
          <h2 className="dn-confirm__title" id={titleId}>
            {title}
          </h2>
        </div>
      )}
      footer={
        <>
          <Button
            type="button"
            variant="secondary"
            onClick={onCancel}
            ref={safe}
            className={cancelClassName}
          >
            {cancelLabel}
          </Button>
          <Button
            type="button"
            variant={destructive ? "destructive" : "primary"}
            onClick={onConfirm}
            loading={loading}
            loadingLabel={loadingLabel}
            icon={lead}
            ref={action}
            className={confirmClassName}
          >
            {confirmLabel}
          </Button>
        </>
      }
    >
      <p
        className="dn-confirm__message"
        id={messageId}
        // A string's line breaks are kept (the link confirmation has two paragraphs).
        style={typeof message === "string" && message.includes("\n") ? { whiteSpace: "pre-line" } : undefined}
      >
        {message}
      </p>
    </Dialog>
  );
};

type Confirm = (options: ConfirmOptions) => Promise<boolean>;

const ConfirmContext = createContext<Confirm | null>(null);

/**
 * Holds the one confirmation dialog of an app. `useConfirm()` below it
 * returns `confirm(options)`, a promise of the answer (true for the action,
 * false for Cancel or Escape).
 */
export const ConfirmProvider = ({ children }: { children: ReactNode }) => {
  const [open, setOpen] = useState<ConfirmOptions | null>(null);
  const answer = useRef<((value: boolean) => void) | null>(null);

  const confirm = useCallback<Confirm>(
    (options) =>
      new Promise<boolean>((resolve) => {
        answer.current?.(false);
        answer.current = resolve;
        setOpen(options);
      }),
    [],
  );

  const reply = (value: boolean) => {
    const resolve = answer.current;
    answer.current = null;
    setOpen(null);
    resolve?.(value);
  };

  return (
    <ConfirmContext.Provider value={confirm}>
      {children}
      {open && (
        <ConfirmDialog
          {...open}
          onConfirm={() => reply(true)}
          onCancel={() => reply(false)}
        />
      )}
    </ConfirmContext.Provider>
  );
};

/** `confirm(options)` of the surrounding ConfirmProvider. */
export const useConfirm = (): Confirm => {
  const confirm = useContext(ConfirmContext);
  if (!confirm)
    throw new Error("useConfirm must be used inside a ConfirmProvider");
  return confirm;
};

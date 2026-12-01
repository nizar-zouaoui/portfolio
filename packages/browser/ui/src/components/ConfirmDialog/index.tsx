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

export type ConfirmOptions = {
  /** A short heading: the question in a few words ("Archive this act?"). */
  title: string;
  /** What will happen, in full sentences. Line breaks are kept. */
  message: ReactNode;
  /** The confirming button names the action: "Archive", "Delete", "Suspend". */
  confirmLabel: string;
  /** The button that answers no (default "Cancel"). */
  cancelLabel?: string;
  /** A destructive action: the confirming button is red. */
  destructive?: boolean;
};

type ConfirmDialogProps = ConfirmOptions & {
  onConfirm: () => void;
  onCancel: () => void;
};

/**
 * A question before an action, in the app's own dialog (never the browser's
 * confirm box): the title, the message, Cancel and a button that names the
 * action, red when it destroys or hides something. Escape and Cancel answer
 * no. The focus starts on Cancel for a destructive action and on the action
 * otherwise, and goes back to the control that opened the dialog.
 */
export const ConfirmDialog = ({
  title,
  message,
  confirmLabel,
  cancelLabel = "Cancel",
  destructive = false,
  onConfirm,
  onCancel,
}: ConfirmDialogProps) => {
  const messageId = useId();
  return (
    <Dialog
      role="alertdialog"
      title={title}
      describedBy={messageId}
      onClose={onCancel}
      closeButton={false}
    >
      <div
        id={messageId}
        className="whitespace-pre-line text-gray-700 dark:text-gray-200"
      >
        {message}
      </div>
      <div className="unified-form-actions">
        <Button
          variant="outline"
          onClick={onCancel}
          data-autofocus={destructive ? true : undefined}
        >
          {cancelLabel}
        </Button>
        <Button
          variant={destructive ? "error" : "primary"}
          onClick={onConfirm}
          data-autofocus={destructive ? undefined : true}
        >
          {confirmLabel}
        </Button>
      </div>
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

import { fireEvent } from "@testing-library/react";
import { onTestFinished, vi } from "vitest";

/**
 * Answers the app's confirmation dialogs (the shared ConfirmDialog, role
 * alertdialog) as they open: the first one with `answers[0]`, the next with
 * `answers[1]`, and so on (the last answer is repeated). true presses the
 * button that names the action, false presses Cancel. Returns a mock called
 * with each dialog's message, in order. The dialog itself (focus, Escape,
 * labels) is tested in @nizar-repo/ui.
 */
export const answerConfirms = (...answers: boolean[]) => {
  const asked = vi.fn<(message: string) => void>();
  const answer = () =>
    answers[Math.min(asked.mock.calls.length - 1, answers.length - 1)] ?? false;

  const observer = new MutationObserver(() => {
    const dialog = document.querySelector<HTMLElement>(
      '[role="alertdialog"]:not([data-answered])',
    );
    if (!dialog) return;
    dialog.setAttribute("data-answered", "");
    const id = dialog.getAttribute("aria-describedby");
    asked((id && document.getElementById(id)?.textContent) || "");
    const buttons = dialog.querySelectorAll("button");
    const button = answer() ? buttons[buttons.length - 1] : buttons[0];
    queueMicrotask(() => fireEvent.click(button));
  });
  observer.observe(document.body, { childList: true, subtree: true });
  onTestFinished(() => observer.disconnect());
  return asked;
};

/**
 * The test mail catcher, for the specs: read by recipient (each test uses
 * its own unique addresses), never another test's mail. See src/mail.ts.
 */
import { expect, Page, Response } from "@playwright/test";

import { confirmationPath, MailMessage } from "../../src/mail";

export type { MailMessage } from "../../src/mail";
export {
  confirmationPath,
  deleteMessagesTo,
  messagesTo,
  readMessage,
  resetPasswordPath,
  waitForMessage,
} from "../../src/mail";

const isConfirmRequest = (response: Response) =>
  response.url().endsWith("/api/email/confirm") && response.request().method() === "POST";

/**
 * Opens a confirmation email's link in `page` as a reader does: the page
 * takes the token off the address bar and sends nothing until the reader
 * presses "Confirm this email address" (checked here), then the token goes
 * in the body of one request. Resolves with that request's answer.
 */
export const confirmThroughLink = async (page: Page, message: MailMessage): Promise<Response> => {
  const sentBeforeClick: string[] = [];
  const watch = (response: Response) => {
    if (isConfirmRequest(response)) sentBeforeClick.push(response.url());
  };
  page.on("response", watch);
  await page.goto(confirmationPath(message));
  const button = page.getByRole("button", { name: "Confirm this email address" });
  await expect(button).toBeVisible();
  expect(new URL(page.url()).hash, "the token left the address bar").toBe("");
  page.off("response", watch);
  expect(sentBeforeClick, "nothing is confirmed before the button is pressed").toEqual([]);
  const answer = page.waitForResponse(isConfirmRequest);
  await button.click();
  return answer;
};

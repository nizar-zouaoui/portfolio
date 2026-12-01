/**
 * The test mail catcher's HTTP API (Mailpit of dev-env/docker-compose.test.yml,
 * 127.0.0.1:8026), read by recipient. Every test and the isolation guard
 * read only the mail of their own unique addresses, and delete only that
 * mail, so they never see or remove another test's messages. Never the
 * developer's own mail catcher (8025).
 */
import { mailApiUrl } from "./config";
import { httpRequest } from "./http";

export type MailSummary = {
  ID: string;
  Subject: string;
  To: { Name: string; Address: string }[];
};

export type MailMessage = MailSummary & { Text: string; HTML: string };

const get = async <T>(path: string): Promise<T> => {
  const response = await httpRequest(`${mailApiUrl()}${path}`, { timeoutMs: 5000 });
  if (response.status !== 200)
    throw new Error(`the test mail catcher answered HTTP ${response.status} on ${path}`);
  return response.json<T>();
};

/** The messages addressed to exactly `address`, newest first. */
export const messagesTo = async (address: string): Promise<MailSummary[]> => {
  const query = encodeURIComponent(`to:"${address}"`);
  const { messages } = await get<{ messages: MailSummary[] }>(`/search?query=${query}&limit=50`);
  return messages.filter((message) =>
    message.To.some((to) => to.Address.toLowerCase() === address.toLowerCase())
  );
};

export const readMessage = (id: string) => get<MailMessage>(`/message/${id}`);

/**
 * Waits until a message to `address` (whose subject matches `subject`, when
 * given) has arrived, and reads it.
 */
export const waitForMessage = async (
  address: string,
  { subject, timeoutMs = 30_000 }: { subject?: RegExp; timeoutMs?: number } = {}
): Promise<MailMessage> => {
  const deadline = Date.now() + timeoutMs;
  for (;;) {
    const found = (await messagesTo(address)).find((message) => !subject || subject.test(message.Subject));
    if (found) return readMessage(found.ID);
    if (Date.now() > deadline)
      throw new Error(`no email${subject ? ` matching ${subject}` : ""} reached ${address} within ${timeoutMs} ms`);
    await new Promise((resolve) => setTimeout(resolve, 250));
  }
};

/** Deletes the messages to these addresses only. */
export const deleteMessagesTo = async (addresses: string[]) => {
  const ids: string[] = [];
  for (const address of addresses) ids.push(...(await messagesTo(address)).map((message) => message.ID));
  if (ids.length === 0) return;
  const response = await httpRequest(`${mailApiUrl()}/messages`, {
    method: "DELETE",
    body: { IDs: ids },
    timeoutMs: 5000,
  });
  if (response.status !== 200)
    throw new Error(`the test mail catcher did not delete the messages (HTTP ${response.status})`);
};

/** A confirmation link of an email: "/confirm-email#token=..." (path and fragment only). */
export const CONFIRMATION_LINK = /https?:\/\/[^\s"'<>]+?(\/confirm-email#token=[A-Za-z0-9_-]{43})/;

/**
 * The path and fragment of the confirmation link in a message's text, so a
 * test opens it on the gateway it uses (the email names the site's address,
 * BASE_URL). The token is never printed: a failure names the message only.
 */
export const confirmationPath = (message: MailMessage): string => {
  const match = CONFIRMATION_LINK.exec(message.Text);
  if (!match) throw new Error(`the email "${message.Subject}" holds no confirmation link`);
  return match[1];
};

/** A password reset link of an email: "/reset-password#token=..." (path and fragment only). */
export const RESET_LINK = /https?:\/\/[^\s"'<>]+?(\/reset-password#token=[A-Za-z0-9_-]{43})/;

/**
 * The path and fragment of the reset link in a message's text, so a test
 * opens it on the gateway it uses. The token is never printed: a failure
 * names the message only.
 */
export const resetPasswordPath = (message: MailMessage): string => {
  const match = RESET_LINK.exec(message.Text);
  if (!match) throw new Error(`the email "${message.Subject}" holds no reset link`);
  return match[1];
};

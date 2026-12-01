/**
 * The test mail catcher, for the specs: read by recipient (each test uses
 * its own unique addresses), never another test's mail. See src/mail.ts.
 */
export type { MailMessage } from "../../src/mail";
export {
  confirmationPath,
  deleteMessagesTo,
  messagesTo,
  readMessage,
  waitForMessage,
} from "../../src/mail";

/**
 * The SMTP connection, through nodemailer. Only this file talks SMTP.
 */
import type { SmtpConfig } from "config";
import type { SMTPTransportOptions } from "nodemailer";
import nodemailer from "nodemailer";

/** A recipient, passed to nodemailer as an object, never as a header string. */
export type Recipient = { name: string; address: string };

export type OutgoingEmail = {
  to: Recipient;
  subject: string;
  text: string;
  html: string;
};

export type Mailer = {
  /** Sends one email; resolves with its Message-ID, rejects with nodemailer's error. */
  send: (email: OutgoingEmail) => Promise<{ messageId: string }>;
  close: () => void;
};

/**
 * The nodemailer transport options for `smtp` (exported for its tests).
 *
 * - `disableFileAccess` and `disableUrlAccess`: content can never make
 *   nodemailer read a file or fetch a URL. As transport options nodemailer
 *   forces them onto every message (mailer/mail-message.js in 10.6.1).
 * - `maxRecipients: 1`: a message to more than one address is refused.
 * - Timeouts for the connection, the greeting and an idle socket, so a
 *   silent server cannot hold the worker.
 * - TLS: `tls` from the first byte; `starttls` must upgrade or the send
 *   fails; `off` ignores STARTTLS (the local mail catcher only, refused in
 *   production by config.ts). Certificates are always checked.
 */
export const transportOptions = (smtp: SmtpConfig): SMTPTransportOptions => ({
  host: smtp.host,
  port: smtp.port,
  secure: smtp.tls === "tls",
  requireTLS: smtp.tls === "starttls",
  ignoreTLS: smtp.tls === "off",
  tls: { rejectUnauthorized: true, minVersion: "TLSv1.2" },
  ...(smtp.auth ? { auth: { user: smtp.auth.user, pass: smtp.auth.pass } } : {}),
  connectionTimeout: smtp.connectionTimeoutMs,
  greetingTimeout: smtp.greetingTimeoutMs,
  socketTimeout: smtp.socketTimeoutMs,
  disableFileAccess: true,
  disableUrlAccess: true,
  maxRecipients: 1,
});

export const createMailer = (smtp: SmtpConfig): Mailer => {
  const transport = nodemailer.createTransport(transportOptions(smtp));
  return {
    send: async ({ to, subject, text, html }) => {
      const info = await transport.sendMail({
        from: smtp.from,
        to: { name: to.name, address: to.address },
        subject,
        text,
        html,
      });
      return { messageId: info.messageId };
    },
    close: () => transport.close(),
  };
};

/**
 * Minimal logger for the clinic APIs. Replaces @edonec/logger (a winston
 * wrapper) with the same call surface and the same line shape:
 *
 *   2026-11-29 18:20:56 [auth] info: message
 *   2026-11-29 18:20:56 [auth] error: message
 *   <stack>
 *   End [auth] error Message
 *
 * Every level is printed (the old logger used level "silly") and all output
 * goes to stdout, as winston's Console transport did. Object messages are
 * printed as indented JSON on the next line. Levels are coloured like
 * winston's colorize(); set NO_COLOR to turn that off.
 */
import { format } from "node:util";

export type LogLevel = "error" | "warn" | "info" | "debug";

export type Logger = Record<
  LogLevel,
  (message: unknown, ...rest: unknown[]) => void
>;

const COLORS: Record<LogLevel, number> = {
  error: 31,
  warn: 33,
  info: 32,
  debug: 34,
};

const pad = (n: number) => String(n).padStart(2, "0");

const timestamp = (date = new Date()) =>
  `${date.getFullYear()}-${pad(date.getMonth() + 1)}-${pad(date.getDate())} ` +
  `${pad(date.getHours())}:${pad(date.getMinutes())}:${pad(date.getSeconds())}`;

const paint = (level: LogLevel) =>
  process.env.NO_COLOR ? level : `\x1b[${COLORS[level]}m${level}\x1b[39m`;

export const formatLine = (
  service: string,
  level: LogLevel,
  message: unknown,
  rest: unknown[] = []
): string => {
  const head = `${timestamp()} [${service}] ${paint(level)}:`;

  if (message instanceof Error) {
    const text = format(message.message, ...rest);
    if (level !== "error") return `${head} ${text}`;
    const stack = message.stack ? `\n${message.stack}` : "";
    return `${head} ${text}${stack}\nEnd [${service}] ${paint(level)} Message`;
  }

  if (typeof message === "object" && message !== null) {
    return `${head} \n${JSON.stringify(message, null, 2)}`;
  }

  const text = format(message, ...rest);
  if (level !== "error") return `${head} ${text}`;
  return `${head} ${text}\nEnd [${service}] ${paint(level)} Message`;
};

/**
 * Creates a logger for one service. The methods do not use `this`, so they
 * can be passed around unbound, for example `promise.catch(logger.error)`.
 */
export const createLogger = (service: string): Logger => {
  const write =
    (level: LogLevel) =>
    (message: unknown, ...rest: unknown[]) => {
      process.stdout.write(`${formatLine(service, level, message, rest)}\n`);
    };

  return {
    error: write("error"),
    warn: write("warn"),
    info: write("info"),
    debug: write("debug"),
  };
};

export default createLogger;

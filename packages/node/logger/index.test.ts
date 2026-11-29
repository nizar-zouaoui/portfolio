import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

import createLogger, { formatLine } from "./index";

const TIMESTAMP = "2026-11-29 18:20:56";

beforeEach(() => {
  vi.useFakeTimers();
  vi.setSystemTime(new Date(2026, 10, 29, 18, 20, 56));
  vi.stubEnv("NO_COLOR", "1");
});
afterEach(() => {
  vi.useRealTimers();
  vi.unstubAllEnvs();
  vi.restoreAllMocks();
});

describe("formatLine", () => {
  it("prints the timestamp, service, level and message", () => {
    expect(formatLine("auth", "info", "ready")).toBe(
      `${TIMESTAMP} [auth] info: ready`
    );
  });

  it("formats extra arguments like console.log", () => {
    expect(formatLine("auth", "warn", "%s users", [3])).toBe(
      `${TIMESTAMP} [auth] warn: 3 users`
    );
  });

  it("closes an error line with an End marker", () => {
    expect(formatLine("auth", "error", "failed")).toBe(
      `${TIMESTAMP} [auth] error: failed\nEnd [auth] error Message`
    );
  });

  it("prints the stack of an Error logged at error level", () => {
    const error = new Error("boom");
    error.stack = "Error: boom\n    at test";

    expect(formatLine("patients", "error", error)).toBe(
      `${TIMESTAMP} [patients] error: boom\nError: boom\n    at test\nEnd [patients] error Message`
    );
  });

  it("prints only the message of an Error below error level", () => {
    expect(formatLine("patients", "warn", new Error("careful"))).toBe(
      `${TIMESTAMP} [patients] warn: careful`
    );
  });

  it("prints an object as indented JSON on the next line", () => {
    expect(formatLine("auth", "debug", { a: 1 })).toBe(
      `${TIMESTAMP} [auth] debug: \n{\n  "a": 1\n}`
    );
  });

  it("colours the level unless NO_COLOR is set", () => {
    vi.stubEnv("NO_COLOR", "");

    expect(formatLine("auth", "error", "x")).toContain("\x1b[31merror\x1b[39m");
    expect(formatLine("auth", "info", "x")).toContain("\x1b[32minfo\x1b[39m");
  });
});

describe("createLogger", () => {
  it("writes one line per call to stdout", () => {
    const write = vi.spyOn(process.stdout, "write").mockImplementation(() => true);
    const logger = createLogger("auth");

    logger.info("hello");

    expect(write).toHaveBeenCalledWith(`${TIMESTAMP} [auth] info: hello\n`);
  });

  it("has methods that work unbound", () => {
    const write = vi.spyOn(process.stdout, "write").mockImplementation(() => true);
    const { error } = createLogger("auth");

    error("detached");

    expect(write).toHaveBeenCalledOnce();
  });
});

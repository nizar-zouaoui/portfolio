import { SERVICE_ROLE_NAME } from "@nizar-repo/route-protection";
import { validateTokenSecure } from "@nizar-repo/route-protection/secureJWT";
import {
  type AxiosAdapter,
  type InternalAxiosRequestConfig,
} from "@nizar-repo/server-sdk";
import type { Jsonified } from "@nizar-repo/server-sdk/json";
import axios, { AxiosError, AxiosHeaders, type AxiosResponse } from "axios";
import {
  afterEach,
  beforeEach,
  describe,
  expect,
  expectTypeOf,
  it,
  type Mock,
  vi,
} from "vitest";

import {
  EMAIL_CALLER_SERVICES,
  IDEMPOTENCY_KEY_PATTERN,
  notificationsApiBaseUrl,
  NotificationsSDK,
  QUEUE_EMAIL_TIMEOUT_MS,
  queueEmail,
  QueueEmailError,
} from "./index";

const EMAIL = {
  template: "welcome",
  to: { userId: "6650aa0000000000000000aa" },
  data: { name: "Amira" },
  idempotencyKey: "welcome:6650aa0000000000000000aa",
};
const QUEUED = {
  id: "6650bb0000000000000000bb",
  template: "welcome",
  status: "queued",
  idempotencyKey: EMAIL.idempotencyKey,
  createdAt: "2026-12-01T08:00:00.000Z",
};

/**
 * Every ApiSDK the client creates gets this adapter (axios's default), so no request leaves
 * the process; `answer` decides what it resolves or rejects with.
 */
const defaultAdapter = axios.defaults.adapter;
let adapter: Mock<AxiosAdapter>;
let answer: (config: InternalAxiosRequestConfig) => Promise<AxiosResponse>;
const lastRequest = () =>
  adapter.mock.calls[adapter.mock.calls.length - 1][0] as InternalAxiosRequestConfig;

const respond = (status: number, data: unknown) => async (config: InternalAxiosRequestConfig) => {
  const response = { data, status, statusText: "", headers: {}, config };
  if (status >= 400)
    throw new AxiosError(`Request failed with status code ${status}`, "ERR_BAD_RESPONSE", config, null, response);
  return response;
};

beforeEach(() => {
  answer = respond(201, QUEUED);
  adapter = vi.fn<AxiosAdapter>((config) => answer(config));
  // The ApiSDK queueEmail creates copies axios's defaults when it is made.
  axios.defaults.adapter = adapter;
});
afterEach(() => {
  axios.defaults.adapter = defaultAdapter;
  vi.unstubAllEnvs();
});

describe("notificationsApiBaseUrl", () => {
  it("is the API's own port outside production, never the gateway", () => {
    vi.stubEnv("NODE_ENV", "development");
    expect(notificationsApiBaseUrl()).toBe("http://localhost:4008/api/v1/notifications");
  });

  it("is the notifications service on the internal network in production", () => {
    vi.stubEnv("NODE_ENV", "production");
    expect(notificationsApiBaseUrl()).toBe("http://notifications:3000/api/v1/notifications");
  });
});

describe("queueEmail", () => {
  it("POSTs the email to /emails with a short timeout", async () => {
    vi.stubEnv("NODE_ENV", "development");

    expect(await queueEmail("auth", EMAIL)).toEqual(QUEUED);

    expect(lastRequest().method).toBe("post");
    expect(lastRequest().url).toBe("http://localhost:4008/api/v1/notifications/emails");
    expect(JSON.parse(lastRequest().data as string)).toEqual(EMAIL);
    expect(lastRequest().timeout).toBe(QUEUE_EMAIL_TIMEOUT_MS);
    expect(QUEUE_EMAIL_TIMEOUT_MS).toBeLessThanOrEqual(5_000);
  });

  it.each(EMAIL_CALLER_SERVICES)(
    "sends a 60-second service token of the %s service with only WRITE_ALL on EMAILS",
    async (service) => {
      await queueEmail(service, EMAIL);

      const authorization = AxiosHeaders.from(lastRequest().headers).get("Authorization") as string;
      const payload = validateTokenSecure(authorization) as ReturnType<typeof validateTokenSecure> & {
        exp: number;
        iat: number;
      };
      expect(payload).toMatchObject({
        userId: `service:${service}`,
        role: {
          name: SERVICE_ROLE_NAME,
          accessResources: [{ accessPrivilege: "WRITE_ALL", resource: "EMAILS" }],
        },
      });
      expect(payload).not.toHaveProperty("practiceId");
      expect(payload.exp - payload.iat).toBe(60);
    }
  );

  it("resolves with the existing email on a repeat (200)", async () => {
    answer = respond(200, QUEUED);

    expect(await queueEmail("auth", EMAIL)).toEqual(QUEUED);
  });

  it("rejects with the status and message when the API refuses", async () => {
    answer = respond(422, { message: "Unprocessable Entity" });

    const error = await queueEmail("auth", EMAIL).catch((caught) => caught);

    expect(error).toBeInstanceOf(QueueEmailError);
    expect(error).toMatchObject({
      status: 422,
      message: "The notifications API answered 422: Unprocessable Entity",
    });
  });

  it("rejects when the API cannot be reached or does not answer in time", async () => {
    const cause = new AxiosError("timeout of 5000ms exceeded", "ECONNABORTED");
    answer = async () => {
      throw cause;
    };

    const error = await queueEmail("auth", EMAIL).catch((caught) => caught);

    expect(error).toBeInstanceOf(QueueEmailError);
    expect(error).toMatchObject({ status: undefined, cause });
  });
});

describe("IDEMPOTENCY_KEY_PATTERN", () => {
  it.each([
    ["auth:confirm:6650aa0000000000000000aa:1", true],
    ["a", true],
    ["k".repeat(200), true],
    ["", false],
    ["k".repeat(201), false],
    ["has space", false],
    ["slash/no", false],
  ])("%j: %s", (key, expected) => {
    expect(IDEMPOTENCY_KEY_PATTERN.test(key)).toBe(expected);
  });
});

/** What each method of an SDK resolves to. */
type Answers<Sdk> = {
  [Method in keyof Sdk]: Sdk[Method] extends (...args: never[]) => Promise<infer Answer>
    ? Answer
    : never;
};

describe("NotificationsSDK answer types", () => {
  it("every method answers JSON (ids and dates as strings): its answer is its own JSON form", () => {
    expectTypeOf<Answers<NotificationsSDK>>().toEqualTypeOf<Jsonified<Answers<NotificationsSDK>>>();
  });
});

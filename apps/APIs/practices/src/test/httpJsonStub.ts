/**
 * Stand-in for helpers/httpJson, the practices API's only way out to another
 * API. Test files that approve applications replace it:
 *
 *   vi.mock("helpers/httpJson", () => import("test/httpJsonStub"));
 *
 * Every call is recorded (URL, headers, body) and answered 200 "OK" unless a
 * test sets `answer` (another status) or `failWith` (a network error or a
 * timeout). No request ever leaves the process.
 */
import type { JsonResponse, PostJsonOptions } from "helpers/httpJson";

export interface RecordedRequest {
  url: string;
  body: unknown;
  options: PostJsonOptions;
}

export const httpStub = {
  calls: [] as RecordedRequest[],
  /** When set, the next calls reject with this error (network error, timeout). */
  failWith: undefined as Error | undefined,
  /** The answer of the next calls (default 200 "OK"). */
  answer: { status: 200, body: "OK" } as JsonResponse,
  /** Runs before answering, for example to wait or to change the database. */
  beforeAnswer: undefined as (() => Promise<void>) | undefined,
  reset() {
    this.calls = [];
    this.failWith = undefined;
    this.answer = { status: 200, body: "OK" };
    this.beforeAnswer = undefined;
  },
};

export const postJson = async (
  url: string,
  body: unknown,
  options: PostJsonOptions = {}
): Promise<JsonResponse> => {
  httpStub.calls.push({ url, body, options });
  if (httpStub.beforeAnswer) await httpStub.beforeAnswer();
  if (httpStub.failWith) throw httpStub.failWith;
  return httpStub.answer;
};

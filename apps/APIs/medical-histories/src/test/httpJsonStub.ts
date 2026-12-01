/**
 * Stand-in for helpers/httpJson, the medical-histories API's only way out to
 * another API (the auth API, when a practice links an account). Every test
 * file gets it (test/setup.ts), so no request ever leaves the process; the
 * developer's own gateway on port 3000 is never asked.
 *
 * Every call is recorded and answered `{ emailConfirmed: true }` unless a
 * test sets `answer` (another status or body) or `failWith` (a network
 * error or a timeout).
 */
import type { JsonRequestOptions, JsonResponse } from "helpers/httpJson";

/** As helpers/httpJson's (that module is the one replaced). */
export const messageOf = (body: unknown) =>
  body && typeof body === "object" && "message" in body
    ? String((body as { message: unknown }).message)
    : String(body);

export interface RecordedRequest {
  url: string;
  options: JsonRequestOptions;
}

const CONFIRMED: JsonResponse = { status: 200, body: { emailConfirmed: true } };

export const httpStub = {
  calls: [] as RecordedRequest[],
  failWith: undefined as Error | undefined,
  answer: CONFIRMED,
  reset() {
    this.calls = [];
    this.failWith = undefined;
    this.answer = CONFIRMED;
  },
};

export const requestJson = async (
  url: string,
  options: JsonRequestOptions = {}
): Promise<JsonResponse> => {
  httpStub.calls.push({ url, options });
  if (httpStub.failWith) throw httpStub.failWith;
  return httpStub.answer;
};

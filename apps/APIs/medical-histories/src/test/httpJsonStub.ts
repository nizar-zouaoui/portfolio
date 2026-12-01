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
  /**
   * Answers a call by its URL before `failWith` and `answer` count (the auth
   * API and the practices API share this stand-in): a response, a promise of
   * one (which may never settle), or nothing to use the default answer.
   */
  respond: undefined as ((url: string) => JsonResponse | Promise<JsonResponse> | undefined) | undefined,
  reset() {
    this.calls = [];
    this.failWith = undefined;
    this.answer = CONFIRMED;
    this.respond = undefined;
  },
};

export const requestJson = async (
  url: string,
  options: JsonRequestOptions = {}
): Promise<JsonResponse> => {
  httpStub.calls.push({ url, options });
  const answered = httpStub.respond?.(url);
  if (answered) return answered;
  if (httpStub.failWith) throw httpStub.failWith;
  return httpStub.answer;
};

/**
 * Stand-in for helpers/httpJson, the notifications API's only way out to
 * another API. Test files replace it:
 *
 *   vi.mock("helpers/httpJson", () => import("test/httpJsonStub"));
 *
 * Every call is recorded and answered 200 "OK" unless a test sets `answer`
 * or `failWith`. No request ever leaves the process.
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

export const httpStub = {
  calls: [] as RecordedRequest[],
  failWith: undefined as Error | undefined,
  answer: { status: 200, body: "OK" } as JsonResponse,
  reset() {
    this.calls = [];
    this.failWith = undefined;
    this.answer = { status: 200, body: "OK" };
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

/**
 * Stand-in for @nizar-repo/medical-histories-sdk (see setup.ts). It records
 * each call with the Authorization header the caller set on its ApiSDK.
 */
import ApiSDK from "@nizar-repo/server-sdk";
import { randomBytes } from "node:crypto";

export interface RecordedCall {
  method: "addMedicalHistoryData";
  authorization: string | undefined;
  body: unknown;
}

export const sdkStub = {
  calls: [] as RecordedCall[],
  /** When set, the next calls reject with this error. */
  failWith: undefined as Error | undefined,
  reset() {
    this.calls = [];
    this.failWith = undefined;
  },
};

export class MedicalHistoriesSDK {
  private authorization: string | undefined;

  constructor(api: ApiSDK) {
    const header = api.api.defaults.headers.common.Authorization;
    this.authorization = typeof header === "string" ? header : undefined;
  }

  async addMedicalHistoryData({ body }: { body: unknown }) {
    sdkStub.calls.push({
      method: "addMedicalHistoryData",
      authorization: this.authorization,
      body,
    });
    if (sdkStub.failWith) throw sdkStub.failWith;
    return randomBytes(12).toString("hex");
  }
}

import { PracticeRouteTypes } from "@nizar-repo/practices-types";
import ApiSDK from "@nizar-repo/server-sdk";
import ServerSDK from "@nizar-repo/server-sdk/sdk";

const isClientRequest = typeof window !== "undefined";

const suffix = "/v1/practices";

const _baseUrl = !isClientRequest
  ? `http://practices:3000/api${suffix}`
  : `/api${suffix}`;

export class PracticesSDK extends ServerSDK {
  private baseUrl: string;

  constructor(api: ApiSDK) {
    super(api);
    this.baseUrl = api.baseURL.force
      ? api.baseURL.hostname + suffix
      : _baseUrl;
  }

  /** The caller's own practice (from its token). */
  async getMyPractice() {
    const response = await this.api.get<
      PracticeRouteTypes["/practices/mine"]["GET"]["response"]
    >(`${this.baseUrl}/practices/mine`);
    return response.data;
  }

  /** Changes name, address or phone number of the caller's own practice. */
  async updateMyPractice({
    body,
  }: {
    body: PracticeRouteTypes["/practices/mine"]["PATCH"]["body"];
  }) {
    const response = await this.api.patch<
      PracticeRouteTypes["/practices/mine"]["PATCH"]["response"]
    >(`${this.baseUrl}/practices/mine`, body);
    return response.data;
  }

  /** Every practice, paginated (administrators). */
  async getPracticesPaginated({
    query,
  }: {
    query: PracticeRouteTypes["/practices/"]["GET"]["query"];
  }) {
    const response = await this.api.get<
      PracticeRouteTypes["/practices/"]["GET"]["response"]
    >(`${this.baseUrl}/practices`, { params: query });
    return response.data;
  }

  /** One practice by id (administrators). */
  async getPracticeById({
    params,
  }: {
    params: PracticeRouteTypes["/practices/:id"]["GET"]["params"];
  }) {
    const response = await this.api.get<
      PracticeRouteTypes["/practices/:id"]["GET"]["response"]
    >(`${this.baseUrl}/practices/${params.id}`);
    return response.data;
  }

  /** Suspends or reactivates a practice (administrators). */
  async updatePracticeStatus({
    params,
    body,
  }: {
    params: PracticeRouteTypes["/practices/:id/status"]["PATCH"]["params"];
    body: PracticeRouteTypes["/practices/:id/status"]["PATCH"]["body"];
  }) {
    const response = await this.api.patch<
      PracticeRouteTypes["/practices/:id/status"]["PATCH"]["response"]
    >(`${this.baseUrl}/practices/${params.id}/status`, body);
    return response.data;
  }
}

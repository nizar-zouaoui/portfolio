import {
  DoctorApplicationRouteTypes,
  DoctorProfileRouteTypes,
  PracticeRouteTypes,
} from "@nizar-repo/practices-types";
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

  /** The caller applies to become a doctor with its own practice. */
  async createApplication({
    body,
  }: {
    body: DoctorApplicationRouteTypes["/applications/"]["POST"]["body"];
  }) {
    const response = await this.api.post<
      DoctorApplicationRouteTypes["/applications/"]["POST"]["response"]
    >(`${this.baseUrl}/applications`, body);
    return response.data;
  }

  /** The caller's own applications, newest first. */
  async getMyApplications() {
    const response = await this.api.get<
      DoctorApplicationRouteTypes["/applications/mine"]["GET"]["response"]
    >(`${this.baseUrl}/applications/mine`);
    return response.data;
  }

  /** Every application, paginated, optionally of one status (administrators). */
  async getApplicationsPaginated({
    query,
  }: {
    query: DoctorApplicationRouteTypes["/applications/"]["GET"]["query"];
  }) {
    const response = await this.api.get<
      DoctorApplicationRouteTypes["/applications/"]["GET"]["response"]
    >(`${this.baseUrl}/applications`, { params: query });
    return response.data;
  }

  /** One application by id (administrators). */
  async getApplicationById({
    params,
  }: {
    params: DoctorApplicationRouteTypes["/applications/:id"]["GET"]["params"];
  }) {
    const response = await this.api.get<
      DoctorApplicationRouteTypes["/applications/:id"]["GET"]["response"]
    >(`${this.baseUrl}/applications/${params.id}`);
    return response.data;
  }

  /**
   * Approves an application (administrators): creates its practice once and
   * grants the role. Also the retry of an approval whose role grant failed.
   */
  async approveApplication({
    params,
  }: {
    params: DoctorApplicationRouteTypes["/applications/:id/approve"]["POST"]["params"];
  }) {
    const response = await this.api.post<
      DoctorApplicationRouteTypes["/applications/:id/approve"]["POST"]["response"]
    >(`${this.baseUrl}/applications/${params.id}/approve`);
    return response.data;
  }

  /** Rejects a pending application with a reason (administrators). */
  async rejectApplication({
    params,
    body,
  }: {
    params: DoctorApplicationRouteTypes["/applications/:id/reject"]["POST"]["params"];
    body: DoctorApplicationRouteTypes["/applications/:id/reject"]["POST"]["body"];
  }) {
    const response = await this.api.post<
      DoctorApplicationRouteTypes["/applications/:id/reject"]["POST"]["response"]
    >(`${this.baseUrl}/applications/${params.id}/reject`, body);
    return response.data;
  }

  /** The caller's own doctor profile (404 before the first save). */
  async getMyDoctorProfile() {
    const response = await this.api.get<
      DoctorProfileRouteTypes["/doctor-profiles/mine"]["GET"]["response"]
    >(`${this.baseUrl}/doctor-profiles/mine`);
    return response.data;
  }

  /** Creates or updates the caller's own doctor profile. */
  async saveMyDoctorProfile({
    body,
  }: {
    body: DoctorProfileRouteTypes["/doctor-profiles/mine"]["PUT"]["body"];
  }) {
    const response = await this.api.put<
      DoctorProfileRouteTypes["/doctor-profiles/mine"]["PUT"]["response"]
    >(`${this.baseUrl}/doctor-profiles/mine`, body);
    return response.data;
  }

  /** Public, no token needed: listed doctors of active practices, one page. */
  async searchPublicDoctors({
    query,
  }: {
    query: DoctorProfileRouteTypes["/public/doctors"]["GET"]["query"];
  }) {
    const response = await this.api.get<
      DoctorProfileRouteTypes["/public/doctors"]["GET"]["response"]
    >(`${this.baseUrl}/public/doctors`, { params: query });
    return response.data;
  }

  /** Public, no token needed: one listed doctor by its slug. */
  async getPublicDoctor({
    params,
  }: {
    params: DoctorProfileRouteTypes["/public/doctors/:slug"]["GET"]["params"];
  }) {
    const response = await this.api.get<
      DoctorProfileRouteTypes["/public/doctors/:slug"]["GET"]["response"]
    >(`${this.baseUrl}/public/doctors/${encodeURIComponent(params.slug)}`);
    return response.data;
  }

  /**
   * Public, no token needed: the visible doctors among these account ids
   * (at most 20), in the order asked; the others are left out.
   */
  async getPublicDoctorsById({ ids }: { ids: string[] }) {
    const response = await this.api.get<
      DoctorProfileRouteTypes["/public/doctors-by-id"]["GET"]["response"]
    >(`${this.baseUrl}/public/doctors-by-id`, { params: { ids: ids.join(",") } });
    return response.data;
  }
}

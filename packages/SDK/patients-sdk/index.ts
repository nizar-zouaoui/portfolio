import { PatientRouteTypes } from "@nizar-repo/patients-types";
import ApiSDK from "@nizar-repo/server-sdk";
import ServerSDK from "@nizar-repo/server-sdk/sdk";
import { Jsonified } from "@nizar-repo/shared-types/json";

const isClientRequest = typeof window !== "undefined";

const suffix = "/v1/patients";

const _baseUrl = !isClientRequest
  ? `http://patients:3000/api${suffix}`
  : `/api${suffix}`;

export class PatientsSDK extends ServerSDK {
  private baseUrl: string;

  constructor(api: ApiSDK) {
    super(api);
    this.baseUrl = api.baseURL.force
      ? api.baseURL.hostname + suffix
      : _baseUrl;
  }

  async getPatientData({
    query,
  }: {
    query: PatientRouteTypes["/patients/"]["GET"]["query"];
  }) {
    // Answered as JSON: ids and dates arrive as strings.
    const response = await this.api.get<
      Jsonified<PatientRouteTypes["/patients/"]["GET"]["response"]>
    >(`${this.baseUrl}/patients`, { params: query });
    return response.data;
  }

  /** Possible matches among the practice's patients (suggestions only). */
  async getPatientMatches({
    query,
  }: {
    query: PatientRouteTypes["/patients/matches"]["GET"]["query"];
  }) {
    const response = await this.api.get<
      PatientRouteTypes["/patients/matches"]["GET"]["response"]
    >(`${this.baseUrl}/patients/matches`, { params: query });
    return response.data;
  }

  async getPatientDataById({
    params,
  }: {
    params: PatientRouteTypes["/patients/:id"]["GET"]["params"];
  }) {
    // Answered as JSON: ids and dates arrive as strings.
    const response = await this.api.get<
      Jsonified<PatientRouteTypes["/patients/:id"]["GET"]["response"]>
    >(`${this.baseUrl}/patients/${params.id}`);
    return response.data;
  }

  async addPatientData({
    body,
  }: {
    body: PatientRouteTypes["/patients/"]["POST"]["body"];
  }) {
    const response = await this.api.post<
      PatientRouteTypes["/patients/"]["POST"]["response"]
    >(`${this.baseUrl}/patients`, body);
    return response.data;
  }

  async updatePatientData({
    params,
    body,
  }: {
    params: PatientRouteTypes["/patients/:id"]["PATCH"]["params"];
    body: PatientRouteTypes["/patients/:id"]["PATCH"]["body"];
  }) {
    const response = await this.api.patch<
      PatientRouteTypes["/patients/:id"]["PATCH"]["response"]
    >(`${this.baseUrl}/patients/${params.id}`, body);
    return response.data;
  }

  /** Archives the patient (DELETE /patients/:id); nothing is deleted. Idempotent. */
  async deletePatientData({
    params,
  }: {
    params: PatientRouteTypes["/patients/:id"]["DELETE"]["params"];
  }) {
    const response = await this.api.delete<
      PatientRouteTypes["/patients/:id"]["DELETE"]["response"]
    >(`${this.baseUrl}/patients/${params.id}`);
    return response.data;
  }

  /** Restores an archived patient; 409 when an active patient has the same identity. */
  async restorePatient({
    params,
  }: {
    params: PatientRouteTypes["/patients/:id/restore"]["POST"]["params"];
  }) {
    const response = await this.api.post<
      PatientRouteTypes["/patients/:id/restore"]["POST"]["response"]
    >(`${this.baseUrl}/patients/${encodeURIComponent(params.id)}/restore`);
    return response.data;
  }

  async addPatientDataBulk({
    body,
  }: {
    body: PatientRouteTypes["/patients/bulk"]["POST"]["body"];
  }) {
    const response = await this.api.post<
      PatientRouteTypes["/patients/bulk"]["POST"]["response"]
    >(`${this.baseUrl}/patients/bulk`, body);
    return response.data;
  }
}

import {
  ActRouteTypes,
  AppointmentRouteTypes,
  AvailabilityRouteTypes,
  BookingRouteTypes,
  MedicalHistoryRouteTypes,
} from "@nizar-repo/medical-histories-types";
import ApiSDK from "@nizar-repo/server-sdk";
import ServerSDK from "@nizar-repo/server-sdk/sdk";

const isClientRequest = typeof window !== "undefined";

const suffix = "/v1/medical-histories";

const _baseUrl = !isClientRequest
  ? `http://medical-histories:3000/api${suffix}`
  : `/api${suffix}`;

export class MedicalHistoriesSDK extends ServerSDK {
  private baseUrl: string;

  constructor(api: ApiSDK) {
    super(api);
    this.baseUrl = api.baseURL.force
      ? api.baseURL.hostname + suffix
      : _baseUrl;
  }

  async getActsPaginated({
    query,
  }: {
    query: ActRouteTypes["/acts/"]["GET"]["query"];
  }) {
    const response = await this.api.get<
      ActRouteTypes["/acts/"]["GET"]["response"]
    >(`${this.baseUrl}/acts`, { params: query });
    return response.data;
  }

  async getActById({
    params,
  }: {
    params: ActRouteTypes["/acts/:id"]["GET"]["params"];
  }) {
    const response = await this.api.get<
      ActRouteTypes["/acts/:id"]["GET"]["response"]
    >(`${this.baseUrl}/acts/${params.id}`);
    return response.data;
  }

  async addAct({
    body,
  }: {
    body: ActRouteTypes["/acts/"]["POST"]["body"];
  }) {
    const response = await this.api.post<
      ActRouteTypes["/acts/"]["POST"]["response"]
    >(`${this.baseUrl}/acts`, body);
    return response.data;
  }

  async updateAct({
    params,
    body,
  }: {
    params: ActRouteTypes["/acts/:id"]["PATCH"]["params"];
    body: ActRouteTypes["/acts/:id"]["PATCH"]["body"];
  }) {
    const response = await this.api.patch<
      ActRouteTypes["/acts/:id"]["PATCH"]["response"]
    >(`${this.baseUrl}/acts/${params.id}`, body);
    return response.data;
  }

  /** Archives the act (DELETE /acts/:id); nothing is deleted. Idempotent. */
  async deleteActData({
    params,
  }: {
    params: ActRouteTypes["/acts/:id"]["DELETE"]["params"];
  }) {
    const response = await this.api.delete<
      ActRouteTypes["/acts/:id"]["DELETE"]["response"]
    >(`${this.baseUrl}/acts/${params.id}`);
    return response.data;
  }

  /** Restores an archived act; 409 when an active act has its name. */
  async restoreAct({
    params,
  }: {
    params: ActRouteTypes["/acts/:id/restore"]["POST"]["params"];
  }) {
    const response = await this.api.post<
      ActRouteTypes["/acts/:id/restore"]["POST"]["response"]
    >(`${this.baseUrl}/acts/${encodeURIComponent(params.id)}/restore`);
    return response.data;
  }

  async getMedicalHistoryDataById({
    params,
    query,
  }: {
    params: MedicalHistoryRouteTypes["/medical-histories/:id"]["GET"]["params"];
    query: MedicalHistoryRouteTypes["/medical-histories/:id"]["GET"]["query"];
  }) {
    const response = await this.api.get<
      MedicalHistoryRouteTypes["/medical-histories/:id"]["GET"]["response"]
    >(`${this.baseUrl}/medical-histories/${params.id}`, { params: query });
    return response.data;
  }

  async addMedicalHistoryData({
    body,
  }: {
    body: MedicalHistoryRouteTypes["/medical-histories/"]["POST"]["body"];
  }) {
    const response = await this.api.post<
      MedicalHistoryRouteTypes["/medical-histories/"]["POST"]["response"]
    >(`${this.baseUrl}/medical-histories`, body);
    return response.data;
  }

  async deleteMedicalHistoryData({
    params,
  }: {
    params: MedicalHistoryRouteTypes["/medical-histories/:id"]["DELETE"]["params"];
  }) {
    const response = await this.api.delete<
      MedicalHistoryRouteTypes["/medical-histories/:id"]["DELETE"]["response"]
    >(`${this.baseUrl}/medical-histories/${params.id}`);
    return response.data;
  }

  async addAppointmentData({
    params,
    body,
  }: {
    params: AppointmentRouteTypes["/appointments/:medicalHistoryId"]["POST"]["params"];
    body: AppointmentRouteTypes["/appointments/:medicalHistoryId"]["POST"]["body"];
  }) {
    const response = await this.api.post<
      AppointmentRouteTypes["/appointments/:medicalHistoryId"]["POST"]["response"]
    >(`${this.baseUrl}/appointments/${params.medicalHistoryId}`, body);
    return response.data;
  }

  async getAppointmentDataById({
    params,
  }: {
    params: AppointmentRouteTypes["/appointments/:id"]["GET"]["params"];
  }) {
    const response = await this.api.get<
      AppointmentRouteTypes["/appointments/:id"]["GET"]["response"]
    >(`${this.baseUrl}/appointments/${params.id}`);
    return response.data;
  }

  async updateAppointmentData({
    params,
    body,
  }: {
    params: AppointmentRouteTypes["/appointments/:id"]["PATCH"]["params"];
    body: AppointmentRouteTypes["/appointments/:id"]["PATCH"]["body"];
  }) {
    const response = await this.api.patch<
      AppointmentRouteTypes["/appointments/:id"]["PATCH"]["response"]
    >(`${this.baseUrl}/appointments/${params.id}`, body);
    return response.data;
  }

  async deleteAppointmentData({
    params,
  }: {
    params: AppointmentRouteTypes["/appointments/:id"]["DELETE"]["params"];
  }) {
    const response = await this.api.delete<
      AppointmentRouteTypes["/appointments/:id"]["DELETE"]["response"]
    >(`${this.baseUrl}/appointments/${params.id}`);
    return response.data;
  }

  async getBookingSettings() {
    const response = await this.api.get<
      AvailabilityRouteTypes["/booking-settings"]["GET"]["response"]
    >(`${this.baseUrl}/booking-settings`);
    return response.data;
  }

  async saveBookingSettings({
    body,
  }: {
    body: AvailabilityRouteTypes["/booking-settings"]["PUT"]["body"];
  }) {
    const response = await this.api.put<
      AvailabilityRouteTypes["/booking-settings"]["PUT"]["response"]
    >(`${this.baseUrl}/booking-settings`, body);
    return response.data;
  }

  async getMyAvailability() {
    const response = await this.api.get<
      AvailabilityRouteTypes["/availability/mine"]["GET"]["response"]
    >(`${this.baseUrl}/availability/mine`);
    return response.data;
  }

  async saveMyAvailability({
    body,
  }: {
    body: AvailabilityRouteTypes["/availability/mine"]["PUT"]["body"];
  }) {
    const response = await this.api.put<
      AvailabilityRouteTypes["/availability/mine"]["PUT"]["response"]
    >(`${this.baseUrl}/availability/mine`, body);
    return response.data;
  }

  async getMyAvailabilityExceptions() {
    const response = await this.api.get<
      AvailabilityRouteTypes["/availability/mine/exceptions"]["GET"]["response"]
    >(`${this.baseUrl}/availability/mine/exceptions`);
    return response.data;
  }

  async addAvailabilityException({
    body,
  }: {
    body: AvailabilityRouteTypes["/availability/mine/exceptions"]["POST"]["body"];
  }) {
    const response = await this.api.post<
      AvailabilityRouteTypes["/availability/mine/exceptions"]["POST"]["response"]
    >(`${this.baseUrl}/availability/mine/exceptions`, body);
    return response.data;
  }

  async deleteAvailabilityException({
    params,
  }: {
    params: AvailabilityRouteTypes["/availability/mine/exceptions/:id"]["DELETE"]["params"];
  }) {
    const response = await this.api.delete<
      AvailabilityRouteTypes["/availability/mine/exceptions/:id"]["DELETE"]["response"]
    >(`${this.baseUrl}/availability/mine/exceptions/${encodeURIComponent(params.id)}`);
    return response.data;
  }

  /** Public: needs no token. */
  async getPublicBookingInfo({
    params,
  }: {
    params: AvailabilityRouteTypes["/public/doctors/:doctorId/booking-info"]["GET"]["params"];
  }) {
    const response = await this.api.get<
      AvailabilityRouteTypes["/public/doctors/:doctorId/booking-info"]["GET"]["response"]
    >(
      `${this.baseUrl}/public/doctors/${encodeURIComponent(params.doctorId)}/booking-info`
    );
    return response.data;
  }

  /** Public: needs no token. */
  async getPublicSlots({
    params,
    query,
  }: {
    params: AvailabilityRouteTypes["/public/doctors/:doctorId/slots"]["GET"]["params"];
    query: AvailabilityRouteTypes["/public/doctors/:doctorId/slots"]["GET"]["query"];
  }) {
    const response = await this.api.get<
      AvailabilityRouteTypes["/public/doctors/:doctorId/slots"]["GET"]["response"]
    >(`${this.baseUrl}/public/doctors/${encodeURIComponent(params.doctorId)}/slots`, {
      params: query,
    });
    return response.data;
  }

  /** The practice's online bookings (READ on APPOINTMENTS), upcoming first. */
  async getOnlineAppointments({
    query,
  }: {
    query: BookingRouteTypes["/appointments/online"]["GET"]["query"];
  }) {
    const response = await this.api.get<
      BookingRouteTypes["/appointments/online"]["GET"]["response"]
    >(`${this.baseUrl}/appointments/online`, { params: query });
    return response.data;
  }

  /**
   * The practice's appointments that overlap [from, to) (READ on
   * APPOINTMENTS; at most six weeks): what the Calendar page shows.
   */
  async getCalendarAppointments({
    query,
  }: {
    query: AppointmentRouteTypes["/appointments/calendar"]["GET"]["query"];
  }) {
    const response = await this.api.get<
      AppointmentRouteTypes["/appointments/calendar"]["GET"]["response"]
    >(`${this.baseUrl}/appointments/calendar`, { params: query });
    return response.data;
  }

  /** Books a free time for the signed-in account. */
  async createBooking({ body }: { body: BookingRouteTypes["/bookings"]["POST"]["body"] }) {
    const response = await this.api.post<BookingRouteTypes["/bookings"]["POST"]["response"]>(
      `${this.baseUrl}/bookings`,
      body
    );
    return response.data;
  }

  /** The signed-in account's own appointments. */
  async getMyBookings({
    query = {},
  }: {
    query?: BookingRouteTypes["/bookings/mine"]["GET"]["query"];
  } = {}) {
    const response = await this.api.get<
      BookingRouteTypes["/bookings/mine"]["GET"]["response"]
    >(`${this.baseUrl}/bookings/mine`, { params: query });
    return response.data;
  }

  /**
   * Links the account that made an online booking to a medical history of
   * the practice (WRITE on MEDICAL_HISTORIES and APPOINTMENTS). Safe to repeat.
   */
  async linkBooking({
    params,
    body,
  }: {
    params: BookingRouteTypes["/appointments/:id/link"]["POST"]["params"];
    body: BookingRouteTypes["/appointments/:id/link"]["POST"]["body"];
  }) {
    const response = await this.api.post<
      BookingRouteTypes["/appointments/:id/link"]["POST"]["response"]
    >(`${this.baseUrl}/appointments/${encodeURIComponent(params.id)}/link`, body);
    return response.data;
  }

  /** The practice removes a medical history's account link (idempotent). */
  async unlinkMedicalHistory({
    params,
  }: {
    params: MedicalHistoryRouteTypes["/medical-histories/:id/link"]["DELETE"]["params"];
  }) {
    const response = await this.api.delete<
      MedicalHistoryRouteTypes["/medical-histories/:id/link"]["DELETE"]["response"]
    >(`${this.baseUrl}/medical-histories/${encodeURIComponent(params.id)}/link`);
    return response.data;
  }

  /**
   * The signed-in account removes its link to the practice of one of its
   * visible appointments (idempotent).
   */
  async unlinkMyRecord({
    params,
  }: {
    params: BookingRouteTypes["/bookings/:id/unlink"]["POST"]["params"];
  }) {
    const response = await this.api.post<
      BookingRouteTypes["/bookings/:id/unlink"]["POST"]["response"]
    >(`${this.baseUrl}/bookings/${encodeURIComponent(params.id)}/unlink`);
    return response.data;
  }

  /** Cancels one of the signed-in account's own bookings. */
  async cancelMyBooking({
    params,
  }: {
    params: BookingRouteTypes["/bookings/:id/cancel"]["POST"]["params"];
  }) {
    const response = await this.api.post<
      BookingRouteTypes["/bookings/:id/cancel"]["POST"]["response"]
    >(`${this.baseUrl}/bookings/${encodeURIComponent(params.id)}/cancel`);
    return response.data;
  }
}

import { APPOINTMENT_STATUS } from "../enums";
import {
  BookingBody,
  LinkBookingBody,
  LinkBookingResult,
  PatientAppointment,
  PatientAppointmentsPage,
  PracticeOnlineAppointmentsPage,
  UnlinkResult,
} from "../models/bookings";

export type BookingRouteTypes = {
  /** Any signed-in account books a free slot for itself. */
  "/bookings": {
    POST: { body: BookingBody; response: PatientAppointment };
  };
  /** The caller's own appointments: upcoming first (soonest first), then past (latest first). */
  "/bookings/mine": {
    GET: {
      query: { page?: number; limit?: number };
      response: PatientAppointmentsPage;
    };
  };
  /** Cancels the caller's own booking (idempotent when already cancelled). */
  "/bookings/:id/cancel": {
    POST: { params: { id: string }; response: PatientAppointment };
  };
  /**
   * The account removes its link to the practice of one of its visible
   * appointments (idempotent).
   */
  "/bookings/:id/unlink": {
    POST: { params: { id: string }; response: UnlinkResult };
  };
  /**
   * A member of the practice links the account that made this online
   * booking to a medical history of the practice (safe to repeat).
   */
  "/appointments/:id/link": {
    POST: { params: { id: string }; body: LinkBookingBody; response: LinkBookingResult };
  };
  /** The practice's online bookings (READ on APPOINTMENTS). */
  "/appointments/online": {
    GET: {
      query: { page?: number; limit?: number; status?: APPOINTMENT_STATUS };
      response: PracticeOnlineAppointmentsPage;
    };
  };
};

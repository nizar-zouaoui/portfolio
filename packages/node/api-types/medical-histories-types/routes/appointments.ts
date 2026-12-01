import {
  AppointmentCreateBody,
  AppointmentUpdateBody,
  LeanAppointmentDocument,
} from "../models/appointments";
import { CalendarAppointments, CalendarQuery } from "../models/calendar";

export type AppointmentRouteTypes = {
  /** The practice's appointments between two instants (READ on APPOINTMENTS). */
  "/appointments/calendar": {
    GET: {
      query: CalendarQuery;
      response: CalendarAppointments;
    };
  };
  "/appointments/:medicalHistoryId": {
    POST: {
      body: AppointmentCreateBody;
      params: {
        medicalHistoryId: string;
      };
      response: string;
    };
  };
  "/appointments/:id": {
    PATCH: {
      body: AppointmentUpdateBody;
      response: string;
      params: {
        id: string;
      };
    };
    DELETE: {
      response: string;
      params: {
        id: string;
      };
    };
    GET: {
      response: LeanAppointmentDocument;
      params: {
        id: string;
      };
    };
  };
};

import {
  AppointmentCreateBody,
  AppointmentUpdateBody,
  LeanAppointmentDocument,
} from "../models/appointments";

export type AppointmentRouteTypes = {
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

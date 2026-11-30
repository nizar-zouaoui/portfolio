import {
  IAvailabilityExceptionBody,
  IAvailabilityRule,
  IBookingSettings,
  IBookingSettingsBody,
  LeanAvailabilityExceptionDocument,
  PublicBookingInfo,
  PublicSlots,
} from "../models/availability";

/** The doctor's own week as GET and PUT /availability/mine answer it. */
export type AvailabilityMine = { rules: IAvailabilityRule[] };

/** The service-only call of the practices API (POST /booking-settings/suspension). */
export type BookingSuspensionBody = {
  suspended: boolean;
  /** When the practice's status changed, as an ISO date (the practices API's clock). */
  changedAt: string;
};

export type AvailabilityRouteTypes = {
  "/booking-settings": {
    GET: { response: IBookingSettings };
    PUT: { body: IBookingSettingsBody; response: IBookingSettings };
  };
  "/booking-settings/suspension": {
    POST: { body: BookingSuspensionBody; response: { practiceSuspended: boolean } };
  };
  "/availability/mine": {
    GET: { response: AvailabilityMine };
    PUT: { body: AvailabilityMine; response: AvailabilityMine };
  };
  "/availability/mine/exceptions": {
    GET: { response: LeanAvailabilityExceptionDocument[] };
    POST: {
      body: IAvailabilityExceptionBody;
      response: LeanAvailabilityExceptionDocument;
    };
  };
  "/availability/mine/exceptions/:id": {
    DELETE: { params: { id: string }; response: string };
  };
  "/public/doctors/:doctorId/booking-info": {
    GET: { params: { doctorId: string }; response: PublicBookingInfo };
  };
  "/public/doctors/:doctorId/slots": {
    GET: {
      params: { doctorId: string };
      query: { actId: string; from?: string; days?: number };
      response: PublicSlots;
    };
  };
};

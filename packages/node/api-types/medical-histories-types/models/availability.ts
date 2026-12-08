import { Jsonified } from "@nizar-repo/shared-types/json";
import { FlattenMaps, Model, Types } from "mongoose";

/**
 * Working hours, closed days and booking settings (build step 5a). Times are
 * local clock times of the practice's time zone; dates are local dates.
 */

/**
 * Working hours and act durations are whole multiples of this many minutes
 * (start and end times on 5-minute clock times: 09:00, 09:05, ...).
 */
export const TIME_STEP_MINUTES = 5;

/** Limits of the booking settings and of what depends on them. */
export const BOOKING_LIMITS = {
  HORIZON_DAYS_MIN: 1,
  HORIZON_DAYS_MAX: 180,
  MIN_NOTICE_MINUTES_MIN: 0,
  /** One week. */
  MIN_NOTICE_MINUTES_MAX: 10080,
  CANCELLATION_DEADLINE_HOURS_MIN: 0,
  /** One week. */
  CANCELLATION_DEADLINE_HOURS_MAX: 168,
  /** At most this many ranges in one doctor's week. */
  RULES_MAX: 70,
  /** A closed period covers at most this many days, both ends included. */
  EXCEPTION_DAYS_MAX: 366,
  EXCEPTION_REASON_MAX: 200,
  /** The public slots route answers at most this many days at once. */
  PUBLIC_SLOT_DAYS_MAX: 14,
  PUBLIC_SLOT_DAYS_DEFAULT: 7,
} as const;

/**
 * Limits of an act's duration: a whole number of minutes, a multiple of
 * TIME_STEP_MINUTES, required when an act is created. It decides how long an
 * appointment for the act lasts and the step between the start times
 * patients are offered. DEFAULT is what an act stored before durations
 * existed reads as.
 */
export const ACT_DURATION_LIMITS = {
  MIN: 5,
  MAX: 480,
  DEFAULT: 30,
} as const;

/** The settings a practice may write (PUT /booking-settings). */
export interface IBookingSettingsBody {
  /** An IANA time zone name, for example Africa/Tunis. */
  timezone: string;
  horizonDays: number;
  minNoticeMinutes: number;
  cancellationDeadlineHours: number;
  onlineBookingEnabled: boolean;
}

/** The booking settings of a practice as the API answers them. */
export interface IBookingSettings extends IBookingSettingsBody {
  /**
   * Set by the practices API when an administrator suspends the practice;
   * never written by the practice itself.
   */
  practiceSuspended: boolean;
}

/** What a practice has before it saves its own settings. */
export const DEFAULT_BOOKING_SETTINGS: IBookingSettings = {
  timezone: "Africa/Tunis",
  horizonDays: 60,
  minNoticeMinutes: 120,
  cancellationDeadlineHours: 24,
  onlineBookingEnabled: false,
  practiceSuspended: false,
};

export interface IBookingSettingsDocument extends IBookingSettings {
  practiceId: string;
  /** When the practices API last changed `practiceSuspended` (its own clock). */
  suspensionChangedAt?: Date;
}
export type LeanBookingSettingsDocument = FlattenMaps<IBookingSettingsDocument> & {
  _id: Types.ObjectId;
  createdAt?: Date;
  updatedAt?: Date;
};
export type BookingSettingsModel = Model<LeanBookingSettingsDocument>;

/** One range of working hours: a weekday and two local clock times. */
export interface IAvailabilityRule {
  /** 0 = Sunday, 1 = Monday ... 6 = Saturday. */
  weekday: number;
  /** "HH:mm", on a 5-minute clock time (TIME_STEP_MINUTES). */
  startTime: string;
  /** "HH:mm", after `startTime`, on a 5-minute clock time. */
  endTime: string;
}

/** A doctor's whole week, one document per doctor. */
export interface IAvailabilityRulesDocument {
  practiceId: string;
  doctorId: string;
  rules: IAvailabilityRule[];
}
export type LeanAvailabilityRulesDocument = FlattenMaps<IAvailabilityRulesDocument> & {
  _id: Types.ObjectId;
  createdAt?: Date;
  updatedAt?: Date;
};
export type AvailabilityRulesModel = Model<LeanAvailabilityRulesDocument>;

/** A closed period of a doctor (both dates included). */
export interface IAvailabilityExceptionBody {
  /** "YYYY-MM-DD", a local date of the practice. */
  fromDate: string;
  /** "YYYY-MM-DD", not before `fromDate`. */
  toDate: string;
  /** Short text for the practice; never public. */
  reason?: string;
}

export interface IAvailabilityExceptionDocument extends IAvailabilityExceptionBody {
  practiceId: string;
  doctorId: string;
}
export type LeanAvailabilityExceptionDocument =
  FlattenMaps<IAvailabilityExceptionDocument> & {
    _id: Types.ObjectId;
    createdAt?: Date;
    updatedAt?: Date;
  };
export type AvailabilityExceptionModel = Model<LeanAvailabilityExceptionDocument>;

/** A closed period as the API's callers read it (JSON: id and dates as strings). */
export type AvailabilityExceptionJson = Jsonified<LeanAvailabilityExceptionDocument>;

/** One act in the public booking information. */
export interface PublicBookableAct {
  id: string;
  name: string;
  durationMinutes: number;
  price: number;
}

/** GET /public/doctors/:doctorId/booking-info. */
export interface PublicBookingInfo {
  timezone: string;
  horizonDays: number;
  acts: PublicBookableAct[];
}

/** GET /public/doctors/:doctorId/slots. */
export interface PublicSlots {
  timezone: string;
  /** Free start times as UTC ISO strings, ascending. */
  slots: string[];
}

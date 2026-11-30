import {
  BookingSettingsModel,
  DEFAULT_BOOKING_SETTINGS,
  LeanBookingSettingsDocument,
  SLOT_MINUTES_CHOICES,
} from "@nizar-repo/medical-histories-types";
import { model, Schema } from "mongoose";

/**
 * One document per practice (`practiceId` unique). A practice without one
 * has DEFAULT_BOOKING_SETTINGS. `practiceSuspended` and
 * `suspensionChangedAt` are written only by the practices API's service
 * call (POST /booking-settings/suspension), never by the practice.
 */
const bookingSettingsSchema = new Schema<LeanBookingSettingsDocument, BookingSettingsModel>(
  {
    practiceId: { type: String, required: true },
    timezone: { type: String, required: true, default: DEFAULT_BOOKING_SETTINGS.timezone },
    slotMinutes: {
      type: Number,
      required: true,
      enum: [...SLOT_MINUTES_CHOICES],
      default: DEFAULT_BOOKING_SETTINGS.slotMinutes,
    },
    horizonDays: { type: Number, required: true, default: DEFAULT_BOOKING_SETTINGS.horizonDays },
    minNoticeMinutes: {
      type: Number,
      required: true,
      default: DEFAULT_BOOKING_SETTINGS.minNoticeMinutes,
    },
    cancellationDeadlineHours: {
      type: Number,
      required: true,
      default: DEFAULT_BOOKING_SETTINGS.cancellationDeadlineHours,
    },
    onlineBookingEnabled: {
      type: Boolean,
      required: true,
      default: DEFAULT_BOOKING_SETTINGS.onlineBookingEnabled,
    },
    practiceSuspended: {
      type: Boolean,
      required: true,
      default: DEFAULT_BOOKING_SETTINGS.practiceSuspended,
    },
    suspensionChangedAt: { type: Date, required: false },
  },
  { timestamps: true }
);

bookingSettingsSchema.index({ practiceId: 1 }, { unique: true });

const BookingSettings = model<LeanBookingSettingsDocument, BookingSettingsModel>(
  "BookingSettings",
  bookingSettingsSchema,
  "bookingsettings"
);

export default BookingSettings;

import {
  BookingSettingsModel,
  DEFAULT_BOOKING_SETTINGS,
  LeanBookingSettingsDocument,
} from "@nizar-repo/medical-histories-types";
import { model, Schema } from "mongoose";

/**
 * One document per practice (`practiceId` unique). A practice without one
 * has DEFAULT_BOOKING_SETTINGS. `practiceSuspended` and
 * `suspensionChangedAt` are written only by the practices API's service
 * call (POST /booking-settings/suspension), never by the practice.
 *
 * The former `slotMinutes` is not a field any more (slot length per act):
 * the start-up migration removes it from stored documents
 * (helpers/migrateSlotLength.ts), and one that still carries it is read
 * without it (services/availability toSettings).
 */
const bookingSettingsSchema = new Schema<LeanBookingSettingsDocument, BookingSettingsModel>(
  {
    practiceId: { type: String, required: true },
    timezone: { type: String, required: true, default: DEFAULT_BOOKING_SETTINGS.timezone },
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

/**
 * The public booking routes (no token): what a patient may know to pick a
 * time with a doctor, and nothing else. Every answer is built from an
 * explicit allow-list; no patient, appointment, note, reason or id other
 * than the act ids is ever in it.
 *
 * Visibility, decided on every request: the doctor id is a 24-hex id; the
 * doctor has stored working hours with at least one range (its practice is
 * the one of those hours); the practice switched online booking on; the
 * practice is not suspended. Otherwise, and for an act that is not a
 * bookable act of that practice, one indistinguishable 404 "Booking not
 * available".
 */
import {
  ACT_DURATION_LIMITS,
  BOOKING_LIMITS,
  IAvailabilityRule,
  PublicBookingInfo,
  PublicSlots,
} from "@nizar-repo/medical-histories-types";
import { APPOINTMENT_STATUS } from "@nizar-repo/medical-histories-types/enums";
import createHttpError from "http-errors";
import Acts from "models/acts";
import Appointments from "models/appointments";
import AvailabilityExceptions from "models/availabilityExceptions";
import AvailabilityRules from "models/availabilityRules";
import { getBookingSettings } from "services/availability";

import { ACTIVE_ACT } from "helpers/findPaginatedActs";
import logger from "helpers/logger";
import {
  computeFreeSlots,
  formatLocalDate,
  localDateOf,
  parseLocalDate,
  SlotInputError,
} from "helpers/slots";

export const NOT_AVAILABLE_MESSAGE = "Booking not available";
const notAvailable = () => createHttpError(404, NOT_AVAILABLE_MESSAGE);

/** The only keys of a public booking answer and of one of its acts. */
export const PUBLIC_BOOKING_INFO_KEYS = ["timezone", "slotMinutes", "horizonDays", "acts"] as const;
export const PUBLIC_ACT_KEYS = ["id", "name", "durationMinutes", "price"] as const;
export const PUBLIC_SLOTS_KEYS = ["timezone", "slots"] as const;

/** At most this many acts in the public answer. */
export const PUBLIC_ACTS_MAX = 100;

const OBJECT_ID = /^[0-9a-f]{24}$/;
const MINUTE = 60_000;
const DAY = 24 * 60 * MINUTE;
const OFFSET_MARGIN = 15 * 60 * MINUTE;

/** The doctor's practice, hours and settings, or the 404. */
export const bookableDoctor = async (doctorId: string) => {
  if (typeof doctorId !== "string" || !OBJECT_ID.test(doctorId)) throw notAvailable();
  const week = await AvailabilityRules.findOne({ doctorId }).lean();
  if (!week || !Array.isArray(week.rules) || week.rules.length === 0) throw notAvailable();
  const settings = await getBookingSettings(week.practiceId);
  if (!settings.onlineBookingEnabled || settings.practiceSuspended) throw notAvailable();
  return { practiceId: week.practiceId, rules: week.rules as IAvailabilityRule[], settings };
};

/** An act patients may book: of the practice, bookable, not archived. */
const bookableActFilter = (practiceId: string) => ({
  practiceId,
  bookableOnline: true,
  ...ACTIVE_ACT,
});

export const getPublicBookingInfo = async (doctorId: string): Promise<PublicBookingInfo> => {
  const { practiceId, settings } = await bookableDoctor(doctorId);
  const acts = await Acts.find(bookableActFilter(practiceId), {
    _id: 1,
    name: 1,
    durationMinutes: 1,
    price: 1,
  })
    .sort({ name: 1, _id: 1 })
    .limit(PUBLIC_ACTS_MAX)
    .lean();
  return {
    timezone: settings.timezone,
    slotMinutes: settings.slotMinutes,
    horizonDays: settings.horizonDays,
    acts: acts.map((act) => ({
      id: act._id.toString(),
      name: act.name,
      durationMinutes: act.durationMinutes ?? ACT_DURATION_LIMITS.DEFAULT,
      price: act.price,
    })),
  };
};

export type PublicSlotsQuery = { actId?: unknown; from?: string; days?: string };

/** A bookable act of the practice (name, price, duration), or the 404. */
export const bookableAct = async (practiceId: string, actId: unknown) => {
  if (typeof actId !== "string" || !OBJECT_ID.test(actId)) throw notAvailable();
  const act = await Acts.findOne(
    { _id: actId, ...bookableActFilter(practiceId) },
    { name: 1, price: 1, durationMinutes: 1 }
  ).lean();
  if (!act) throw notAvailable();
  return {
    id: act._id.toString(),
    name: act.name,
    price: act.price,
    durationMinutes: act.durationMinutes ?? ACT_DURATION_LIMITS.DEFAULT,
  };
};

type BookableDoctor = Awaited<ReturnType<typeof bookableDoctor>>;

/**
 * The free start times (UTC ISO strings) of `doctorId` for an act of
 * `durationMinutes` on `days` local dates from `fromDate`: the doctor's hours
 * minus closed days, minus the practice's BOOKED appointments that block the
 * doctor, within notice and horizon (helpers/slots computeFreeSlots). Used by
 * the public slots route and, again, by every booking. Throws a
 * SlotInputError for stored data the computation refuses.
 */
export const freeSlotsOf = async (
  { practiceId, rules, settings }: BookableDoctor,
  {
    doctorId,
    durationMinutes,
    fromDate,
    days,
    now,
  }: { doctorId: string; durationMinutes: number; fromDate: string; days: number; now: Date }
) => {
  const fromDay = parseLocalDate(fromDate)!;
  const lastDate = formatLocalDate(fromDay + days - 1);
  // Every real instant of the asked local dates lies in this window.
  const windowStart = new Date(fromDay * DAY - OFFSET_MARGIN);
  const windowEnd = new Date(
    (fromDay + days) * DAY + OFFSET_MARGIN + durationMinutes * MINUTE
  );

  const [exceptions, appointments] = await Promise.all([
    AvailabilityExceptions.find(
      { practiceId, doctorId, toDate: { $gte: fromDate }, fromDate: { $lte: lastDate } },
      { _id: 0, fromDate: 1, toDate: 1 }
    ).lean(),
    // Uses APPOINTMENT_SLOT_INDEX. Only BOOKED appointments of the practice
    // that are this doctor's or nobody's can block a slot.
    Appointments.find(
      {
        practiceId,
        status: APPOINTMENT_STATUS.BOOKED,
        startsAt: { $lt: windowEnd },
        endsAt: { $gt: windowStart },
        $or: [{ doctorId }, { doctorId: null }, { doctorId: "" }],
      },
      { _id: 0, startsAt: 1, endsAt: 1, status: 1, doctorId: 1 }
    ).lean(),
  ]);

  return computeFreeSlots({
    timezone: settings.timezone,
    slotMinutes: settings.slotMinutes,
    minNoticeMinutes: settings.minNoticeMinutes,
    horizonDays: settings.horizonDays,
    rules,
    exceptions,
    appointments,
    doctorId,
    durationMinutes,
    fromDate,
    days,
    now,
  });
};

export const getPublicSlots = async (
  doctorId: string,
  query: PublicSlotsQuery,
  now: Date = new Date()
): Promise<PublicSlots> => {
  const doctor = await bookableDoctor(doctorId);
  const act = await bookableAct(doctor.practiceId, query.actId);
  const fromDate = query.from ?? localDateOf(now, doctor.settings.timezone);
  const days = query.days ? Number(query.days) : BOOKING_LIMITS.PUBLIC_SLOT_DAYS_DEFAULT;

  try {
    const slots = await freeSlotsOf(doctor, {
      doctorId,
      durationMinutes: act.durationMinutes,
      fromDate,
      days,
      now,
    });
    return { timezone: doctor.settings.timezone, slots };
  } catch (error) {
    // Stored data the computation refuses (for example hours left off a new
    // slot grid by a race): nothing is offered rather than a guess.
    if (error instanceof SlotInputError) {
      logger.warn(`Slots of doctor ${doctorId} not computed: ${error.message}`);
      throw notAvailable();
    }
    throw error;
  }
};

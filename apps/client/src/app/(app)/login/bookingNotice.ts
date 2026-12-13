// Server code only: the sign-in page's line about the booking it came from.
import { formatDateTime } from "@nizar-repo/ui/src/format";
import "server-only";

import { parseBookingChoice } from "helpers/booking";
import { doctorName } from "helpers/doctors";
import { findDoctor } from "helpers/doctors.server";
import { findBookingInfo } from "helpers/patientApi.server";

/** The practices' time zone when the booking's own cannot be read. */
const DEFAULT_TIME_ZONE = "Africa/Tunis";

const LINE_END = "You come back to this choice afterwards.";

/**
 * For a return path to /book (?doctor=&act=&at=): "Thu 17 Dec 2026, 10:30,
 * Check-up with Dr. Amira Ben Salah. You come back to this choice
 * afterwards.", read from the same public calls the booking page makes; the
 * parts that cannot be read are left out. Null for any other return path.
 */
export const bookingNoticeText = async (next: string | null): Promise<string | null> => {
  if (!next) return null;
  const url = new URL(next, "https://dentini.invalid");
  if (url.pathname !== "/book") return null;
  const choice = parseBookingChoice(Object.fromEntries(url.searchParams));
  if (!choice) return LINE_END;
  try {
    const doctor = await findDoctor(choice.slug);
    const info = doctor ? await findBookingInfo(doctor.doctorId) : null;
    const act = info?.acts.find((entry) => entry.id === choice.actId);
    const when = formatDateTime(choice.at, info?.timezone || DEFAULT_TIME_ZONE);
    const what = act && doctor ? `, ${act.name} with ${doctorName(doctor)}` : doctor ? ` with ${doctorName(doctor)}` : "";
    return `${when}${what}. ${LINE_END}`;
  } catch {
    return `${formatDateTime(choice.at, DEFAULT_TIME_ZONE)}. ${LINE_END}`;
  }
};

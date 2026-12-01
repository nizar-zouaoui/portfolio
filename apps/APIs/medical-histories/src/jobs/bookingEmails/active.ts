import type { BookingEmailsJob } from "./index";

/**
 * The booking emails job this process runs (set by src/start.ts). An event
 * that makes a notice owed kicks it, so emails normally go out at once.
 * Unit and route tests start no job: there, an event only marks the notices.
 */
let active: BookingEmailsJob | undefined;

export const setActiveBookingEmailsJob = (job: BookingEmailsJob | undefined) => {
  active = job;
};

/** Never throws and never waits: a request is never slowed by an email. */
export const kickBookingEmails = () => {
  try {
    active?.kick();
  } catch {
    // The periodic pass is the safety net.
  }
};

import { queueEmail, QueueEmailError } from "@nizar-repo/notifications-sdk";
import app from "app";
import { bookingEmailsConfig } from "config";
import { createBookingEmailsJob } from "jobs/bookingEmails";
import { setActiveBookingEmailsJob } from "jobs/bookingEmails/active";
import { connect, ConnectOptions } from "mongoose";
import type { Server } from "node:http";
import { cachedEmailNames } from "services/practicesApi";

import logger from "helpers/logger";
import { migrateActArchive } from "helpers/migrateActArchive";
import { migrateActBookingFields } from "helpers/migrateActBooking";
import { migrateActSnapshots } from "helpers/migrateActSnapshots";
import { migrateAppointments } from "helpers/migrateAppointments";
import { migrateBookingIndex } from "helpers/migrateBookingIndex";
import { migrateLinkIndex } from "helpers/migrateLinkIndex";
import { migrateClinicalDataToPractices } from "helpers/migratePractice";
import { migrateSlotLength } from "helpers/migrateSlotLength";

/**
 * Connects to the database, migrates the stored appointments, places the
 * stored clinical data in a practice, gives existing acts their booking
 * fields, ensures the online booking index and the account link index,
 * gives acts their archive flag and the active-name index, backfills the act
 * names and prices of existing appointments, removes the former slot
 * length and gives upcoming online bookings 5-minute units, starts the booking emails job
 * (email step 4), then listens. The booking email settings are read first.
 * When the settings, the connection or a migration fails, the returned
 * promise rejects and the server never listens.
 *
 * The job needs no migration: appointments stored before it carry no owed
 * notice, so nothing is mailed about them; a BOOKED one that starts within
 * the reminder window gets its reminder (never one that has begun).
 */
export type RunningService = {
  /** Stops the job (after its current appointment), then the listener. */
  stop: () => Promise<void>;
};

export const start = async (): Promise<RunningService> => {
  const config = bookingEmailsConfig();
  const databaseConfig: ConnectOptions = {
    user: process.env.DATABASE_USER,
    pass: process.env.DATABASE_PASSWORD,
  };
  const PORT = process.env.PORT || 4000;

  await connect(`${process.env.DATABASE_URI}`, databaseConfig);
  await migrateAppointments();
  await migrateClinicalDataToPractices();
  await migrateActBookingFields();
  await migrateBookingIndex();
  await migrateLinkIndex();
  await migrateActArchive();
  await migrateActSnapshots();
  await migrateSlotLength();

  const job = createBookingEmailsJob({
    config,
    queue: (body) => queueEmail("medical-histories", body),
    // The practice's and the doctor's names, cached for a minute per practice
    // and doctor; an email never waits on them or fails without them.
    getNames: cachedEmailNames(),
    // Never the error object of a failed queueing: it holds the request,
    // with its service token and the email's data.
    onError: (error) =>
      logger.error(
        error instanceof QueueEmailError
          ? `A booking email could not be queued (${error.status ?? "no answer"}); it is tried again later`
          : error
      ),
  });
  setActiveBookingEmailsJob(job);
  job.start();

  const server: Server = app.listen(PORT, (error) => {
    // Express 5 passes listen errors (e.g. EADDRINUSE) here instead of throwing.
    if (error) throw error;
    logger.info(`🚀 Server listening at http://localhost:${PORT}`);
  });

  return {
    stop: async () => {
      setActiveBookingEmailsJob(undefined);
      await job.stop();
      await new Promise<void>((resolve) => (server ? server.close(() => resolve()) : resolve()));
    },
  };
};

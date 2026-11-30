import app from "app";
import { connect, ConnectOptions } from "mongoose";

import logger from "helpers/logger";
import { migrateActArchive } from "helpers/migrateActArchive";
import { migrateActBookingFields } from "helpers/migrateActBooking";
import { migrateActSnapshots } from "helpers/migrateActSnapshots";
import { migrateAppointments } from "helpers/migrateAppointments";
import { migrateBookingIndex } from "helpers/migrateBookingIndex";
import { migrateLinkIndex } from "helpers/migrateLinkIndex";
import { migrateClinicalDataToPractices } from "helpers/migratePractice";

/**
 * Connects to the database, migrates the stored appointments, places the
 * stored clinical data in a practice, gives existing acts their booking
 * fields, ensures the online booking index and the account link index,
 * gives acts their archive flag and the active-name index, backfills the act
 * names and prices of existing appointments, then listens. When the
 * connection or a migration fails, the returned promise rejects and the
 * server never listens.
 */
export const start = async () => {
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
  app.listen(PORT, (error) => {
    // Express 5 passes listen errors (e.g. EADDRINUSE) here instead of throwing.
    if (error) throw error;
    logger.info(`🚀 Server listening at http://localhost:${PORT}`);
  });
};

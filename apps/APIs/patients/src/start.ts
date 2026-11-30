import app from "app";
import { connect, ConnectOptions } from "mongoose";

import logger from "helpers/logger";
import { migratePatientArchive } from "helpers/migratePatientArchive";
import { migratePatientsToPractices } from "helpers/migratePractice";

/**
 * Connects to the database, places the stored patients in a practice, gives
 * them the archive flag and the active-identity index, then listens. When
 * the connection or a migration fails, the returned promise rejects and the
 * server never listens.
 */
export const start = async () => {
  const databaseConfig: ConnectOptions = {
    user: process.env.DATABASE_USER,
    pass: process.env.DATABASE_PASSWORD,
  };
  const PORT = process.env.PORT || 4000;

  await connect(`${process.env.DATABASE_URI}`, databaseConfig);
  await migratePatientsToPractices();
  await migratePatientArchive();
  app.listen(PORT, (error) => {
    // Express 5 passes listen errors (e.g. EADDRINUSE) here instead of throwing.
    if (error) throw error;
    logger.info(`🚀 Server listening at http://localhost:${PORT}`);
  });
};

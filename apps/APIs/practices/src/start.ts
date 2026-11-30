import app from "app";
import DoctorApplications from "models/doctorApplications";
import { connect, ConnectOptions } from "mongoose";

import { ensureFirstPractice } from "helpers/ensureFirstPractice";
import logger from "helpers/logger";

/**
 * Connects to the database, makes sure the first practice exists and the
 * doctor applications' indexes (one pending application per account) are
 * built, then listens. When the connection or that step fails, the returned promise
 * rejects and the server never listens.
 */
export const start = async () => {
  const databaseConfig: ConnectOptions = {
    user: process.env.DATABASE_USER,
    pass: process.env.DATABASE_PASSWORD,
  };
  const PORT = process.env.PORT || 4007;

  await connect(`${process.env.DATABASE_URI}`, databaseConfig);
  await ensureFirstPractice();
  await DoctorApplications.init();
  app.listen(PORT, (error) => {
    // Express 5 passes listen errors (e.g. EADDRINUSE) here instead of throwing.
    if (error) throw error;
    logger.info(`🚀 Server listening at http://localhost:${PORT}`);
  });
};

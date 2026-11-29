import app from "app";
import mongoose, { connect, ConnectOptions } from "mongoose";

import logger from "helpers/logger";
import { seed } from "helpers/seed";

const databaseConfig: ConnectOptions = {
  user: process.env.DATABASE_USER,
  pass: process.env.DATABASE_PASSWORD,
};

const PORT = process.env.PORT || 4001;
mongoose.Promise = Promise;
connect(`${process.env.DATABASE_URI}`, databaseConfig)
  .then(() => {
    app.listen(PORT, (error) => {
      // Express 5 passes listen errors (e.g. EADDRINUSE) here instead of throwing.
      if (error) throw error;
      seed().catch(logger.error);
      logger.info(`🚀 Server listening at http://localhost:${PORT}`);
    });
  })
  .catch(logger.error);

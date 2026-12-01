import app from "app";
import { loadConfig } from "config";
import Emails from "models/emails";
import { connect, ConnectOptions } from "mongoose";
import type { Server } from "node:http";
import { getUserContact } from "services/authApi";
import { createMailer } from "services/mailer";
import { renderContext } from "templates/render";
import { createEmailWorker } from "worker";
import { setActiveWorker } from "worker/active";

import logger from "helpers/logger";

export type RunningService = {
  /** Stops the worker (after its current email), the listener and the SMTP transport. */
  stop: () => Promise<void>;
};

/**
 * Reads the configuration (in production it refuses incomplete mail
 * settings), connects to the database, builds the outbox's indexes (one
 * email per idempotency key, the claim's index, the 30-day expiry), starts
 * the worker, then listens. When any step fails, the returned promise
 * rejects and the server never listens.
 */
export const start = async (): Promise<RunningService> => {
  const config = loadConfig(process.env);
  const databaseConfig: ConnectOptions = {
    user: process.env.DATABASE_USER,
    pass: process.env.DATABASE_PASSWORD,
  };
  const PORT = process.env.PORT || 4008;

  await connect(`${process.env.DATABASE_URI}`, databaseConfig);
  await Emails.init();

  const mailer = createMailer(config.smtp);
  const worker = createEmailWorker({
    config: config.worker,
    mailer,
    getContact: getUserContact,
    renderContext: renderContext(config.linksBaseUrl),
    onError: logger.error,
  });
  setActiveWorker(worker);
  worker.start();

  const server: Server = app.listen(PORT, (error) => {
    // Express 5 passes listen errors (e.g. EADDRINUSE) here instead of throwing.
    if (error) throw error;
    logger.info(`🚀 Server listening at http://localhost:${PORT}`);
  });

  return {
    stop: async () => {
      setActiveWorker(undefined);
      await worker.stop();
      await new Promise<void>((resolve) => server.close(() => resolve()));
      mailer.close();
    },
  };
};

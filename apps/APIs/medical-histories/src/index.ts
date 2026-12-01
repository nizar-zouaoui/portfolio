import mongoose from "mongoose";
import { RunningService, start } from "start";

import logger from "helpers/logger";

mongoose.Promise = Promise;

let service: RunningService | undefined;

// On shutdown the booking emails job finishes the appointment it is working
// on, then everything closes. An appointment left under a lease by a hard
// kill is taken again once its lease runs out.
const shutdown = async (signal: string) => {
  logger.info(`${signal}: stopping`);
  await service?.stop().catch((error) => logger.error(error));
  await mongoose.disconnect().catch(() => undefined);
  process.exit(0);
};
process.once("SIGINT", () => void shutdown("SIGINT"));
process.once("SIGTERM", () => void shutdown("SIGTERM"));

// A failed setting, connection or start-up migration stops here: the API
// never listens.
start()
  .then((running) => {
    service = running;
  })
  .catch(async (error) => {
    logger.error(error);
    await mongoose.disconnect().catch(() => undefined);
    process.exitCode = 1;
  });

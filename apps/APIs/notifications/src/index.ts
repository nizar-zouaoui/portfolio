import mongoose from "mongoose";
import { RunningService, start } from "start";

import logger from "helpers/logger";

mongoose.Promise = Promise;

let service: RunningService | undefined;

// On shutdown the worker finishes the email it is sending, then everything
// closes. An email left "sending" by a hard kill is sent again once its
// lease runs out.
const shutdown = async (signal: string) => {
  logger.info(`${signal}: stopping`);
  await service?.stop().catch((error) => logger.error(error));
  await mongoose.disconnect().catch(() => undefined);
  process.exit(0);
};
process.once("SIGINT", () => void shutdown("SIGINT"));
process.once("SIGTERM", () => void shutdown("SIGTERM"));

// A failed configuration, connection or start-up step stops here: the API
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

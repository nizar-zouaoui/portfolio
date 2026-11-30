import mongoose from "mongoose";
import { start } from "start";

import logger from "helpers/logger";

mongoose.Promise = Promise;

// A failed connection or start-up migration stops here: the API never listens.
start().catch(async (error) => {
  logger.error(error);
  await mongoose.disconnect().catch(() => undefined);
  process.exitCode = 1;
});

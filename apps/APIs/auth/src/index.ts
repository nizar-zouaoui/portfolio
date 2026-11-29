import cors from "cors";
import express from "express";
import { baseUrl } from "init";
import mongoose, { connect, ConnectOptions } from "mongoose";
import router from "routes";

import logger from "helpers/logger";

const databaseConfig: ConnectOptions = {
  user: process.env.DATABASE_USER,
  pass: process.env.DATABASE_PASSWORD,
};

const app = express();
// Express 5 defaults to the "simple" query parser; keep Express 4's "extended".
app.set("query parser", "extended");
const PORT = process.env.PORT || 4001;
app.use(
  cors({
    credentials: true,
  })
);
app.use(express.json());
// Express 5 leaves req.body undefined when nothing was parsed; Express 4 set {}.
app.use((req, _res, next) => {
  if (req.body === undefined) req.body = {};
  next();
});
app.use(baseUrl, router);
mongoose.Promise = Promise;
connect(`${process.env.DATABASE_URI}`, databaseConfig)
  .then(() => {
    app.listen(PORT, (error) => {
      // Express 5 passes listen errors (e.g. EADDRINUSE) here instead of throwing.
      if (error) throw error;
      import("helpers/seed");
      logger.info(`🚀 Server listening at http://localhost:${PORT}`);
    });
  })
  .catch(logger.error);

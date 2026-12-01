import { errorHandler, notFoundHandler } from "@nizar-repo/custom-router";
import express from "express";
import { baseUrl } from "init";
import router from "routes";
// Registers the production email templates (the queue route checks data
// against them; the worker builds the emails from them).
import "templates/production";

import logger from "helpers/logger";

/**
 * The configured Express app, without a database connection, a worker or a
 * listening socket (src/start.ts does those), so tests can drive it with
 * supertest.
 *
 * Only other APIs call this one, server to server, and the Nginx gateway has
 * no route to it: no CORS headers and no trusted proxy, unlike the APIs
 * that browsers reach.
 */
const app: express.Express = express();
// Express 5 defaults to the "simple" query parser; keep Express 4's "extended".
app.set("query parser", "extended");
// An email's data is small; anything bigger is refused (413).
app.use(express.json({ limit: "32kb" }));
// Express 5 leaves req.body undefined when nothing was parsed; Express 4 set {}.
app.use((req, _res, next) => {
  if (req.body === undefined) req.body = {};
  next();
});
app.use(baseUrl, router);
// Every error is JSON: unknown routes (404), protectRoute (401, 403), the body
// parser (400 malformed JSON, 413 too large) and anything else passed to next().
app.use(notFoundHandler);
app.use(errorHandler({ onServerError: logger.error }));

export default app;

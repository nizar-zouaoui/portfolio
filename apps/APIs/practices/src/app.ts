import { allowedOrigins } from "@nizar-repo/auth-types/security/origins";
import { errorHandler, notFoundHandler } from "@nizar-repo/custom-router";
import { corsOptionsFor } from "@nizar-repo/custom-router/cors";
import { trustProxyFromEnv } from "@nizar-repo/custom-router/trustProxy";
import cors from "cors";
import express from "express";
import { baseUrl } from "init";
import router from "routes";

import logger from "helpers/logger";

/**
 * The configured Express app, without a database connection or a listening
 * socket (src/index.ts does both), so tests can drive it with supertest.
 */
const app: express.Express = express();
// Express 5 defaults to the "simple" query parser; keep Express 4's "extended".
app.set("query parser", "extended");
// req.ip is the client address the Nginx gateway saw, never a value the
// client wrote into X-Forwarded-For itself (TRUSTED_PROXIES, see
// custom-router/trustProxy.ts).
app.set("trust proxy", trustProxyFromEnv());
// CORS headers only for the site's own origins (CORS_ORIGINS, default: the
// origin of BASE_URL); other origins get none. The same list is the CSRF
// origin check of route-protection.
app.use(cors(corsOptionsFor(allowedOrigins(process.env))));
app.use(express.json());
// Express 5 leaves req.body undefined when nothing was parsed; Express 4 set {}.
app.use((req, _res, next) => {
  if (req.body === undefined) req.body = {};
  next();
});
app.use(baseUrl, router);
// Every error is JSON: unknown routes (404), protectRoute (401, 403), the body
// parser (400 malformed JSON) and anything else passed to next().
app.use(notFoundHandler);
app.use(errorHandler({ onServerError: logger.error }));

export default app;

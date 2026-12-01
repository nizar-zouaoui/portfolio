import CustomRouter from "@nizar-repo/custom-router";

import logger from "helpers/logger";

export const baseUrl = "/api/v1/notifications";

export const router = CustomRouter({ onServerError: logger.error })();

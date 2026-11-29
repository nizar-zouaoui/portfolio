import type { FullResult, Reporter } from "@playwright/test/reporter";
import fs from "node:fs";
import path from "node:path";

import { E2E_DIR } from "./config";

/**
 * Keeps the HTML report only when the run did not pass. Listed after the
 * HTML reporter, so its onEnd runs once the report has been written.
 */
export default class KeepReportOnFailure implements Reporter {
  onEnd(result: FullResult) {
    if (result.status === "passed")
      fs.rmSync(path.join(E2E_DIR, "playwright-report"), { recursive: true, force: true });
  }

  printsToStdio() {
    return false;
  }
}

import { randomBytes } from "node:crypto";

import { runIsolationGuard } from "./guard";
import { startStack, stopStack } from "./stack";

/**
 * Starts the stack for this run and proves it is isolated before any test.
 * Values set on process.env here reach the test workers.
 */
export default async function globalSetup() {
  // Letters and digits only: it is part of database names.
  const runId = `${Date.now().toString(36)}${randomBytes(3).toString("hex")}`;
  process.env.E2E_RUN_ID = runId;
  const state = await startStack(runId);
  try {
    // Each worker logs the administrator in itself (tests/support/fixtures.ts).
    await runIsolationGuard(runId);
    console.log(`[e2e stack] isolation guard passed for run ${runId}`);
  } catch (error) {
    await stopStack(state).catch(() => undefined);
    throw error;
  }
}

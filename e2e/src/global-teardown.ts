import { readState, stopStack } from "./stack";

/**
 * Stops every process the run started (whole process trees), checks that the
 * seven app ports are free, drops the run's databases and removes the test
 * containers the run started. Runs even when global set-up failed half-way.
 */
export default async function globalTeardown() {
  const state = readState();
  // Only this run's own stack; an interrupted earlier run is cleaned up by the
  // next run's set-up, which can tell whether its owner is still alive.
  if (state && state.runId === process.env.E2E_RUN_ID) await stopStack(state);
}

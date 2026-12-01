import { execFileSync } from "node:child_process";

import { APPS, FALLBACK_GATEWAY_PORT, TEST_COMPOSE } from "../src/config";
import globalSetup from "../src/global-setup";
import { isPortInUse } from "../src/http";
import { readState } from "../src/stack";

/**
 * The suite's own global set-up (it starts the whole stack on a disposable
 * test database and mail catcher and runs the isolation guard).
 *
 * Two environment variables, for developing the tool without paying for a
 * stack start on every try (a start leaves thousands of sockets in
 * TIME_WAIT on this laptop):
 * - SHOTS_KEEP=1: do not stop the stack at the end (teardown.ts), and reuse
 *   a stack a previous kept run left running, when there is one.
 * - SHOTS_STOP=1: start nothing; the teardown stops the kept stack through
 *   the suite's own `stopStack`.
 */
const gatewayOriginOfRunningStack = () => {
  const published = execFileSync("docker", ["port", TEST_COMPOSE.gatewayContainer, "443/tcp"], {
    encoding: "utf8",
  });
  const port = Number(published.split(/\r?\n/)[0].split(":").pop() ?? FALLBACK_GATEWAY_PORT);
  return `https://localhost:${port}`;
};

export default async function shotsSetup() {
  const state = readState();
  if (process.env.SHOTS_STOP === "1") {
    if (state) process.env.E2E_RUN_ID = state.runId;
    return;
  }
  if (process.env.SHOTS_KEEP === "1" && state) {
    const busy = await Promise.all(APPS.map((app) => isPortInUse(app.port)));
    if (busy.every(Boolean)) {
      process.env.E2E_RUN_ID = state.runId;
      process.env.E2E_GATEWAY_ORIGIN = gatewayOriginOfRunningStack();
      console.log(`[shots] reusing the kept stack of run ${state.runId}`);
      return;
    }
  }
  await globalSetup();
}

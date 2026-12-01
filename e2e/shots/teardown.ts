import globalTeardown from "../src/global-teardown";

/** The suite's own teardown, unless SHOTS_KEEP=1 asked to keep the stack running. */
export default async function shotsTeardown() {
  if (process.env.SHOTS_KEEP === "1" && process.env.SHOTS_STOP !== "1") {
    console.log("[shots] SHOTS_KEEP=1: the stack is left running; stop it with `pnpm shots --stop`");
    return;
  }
  await globalTeardown();
}

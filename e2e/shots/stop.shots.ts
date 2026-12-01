import { test } from "@playwright/test";

/** `pnpm shots --stop`: set-up and teardown do all the work (SHOTS_STOP=1). */
test("stop the kept stack", () => {
  test.skip(process.env.SHOTS_STOP !== "1", "only run through `pnpm shots --stop`");
});

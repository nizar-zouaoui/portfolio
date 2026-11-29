import { nodePreset } from "@nizar-repo/vitest-config/node";

// Repository checks (envSecrets.test.ts); the presets themselves are
// exercised by every other workspace's tests.
export default nodePreset();

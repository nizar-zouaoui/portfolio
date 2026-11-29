import { useTestJwtSecret } from "@nizar-repo/route-protection/testing";
import { vi } from "vitest";

useTestJwtSecret();

// The patients API calls the medical-histories API through its SDK. Tests
// replace the SDK, so no request ever leaves the process.
vi.mock("@nizar-repo/medical-histories-sdk", () => import("./medicalHistoriesSdkStub"));

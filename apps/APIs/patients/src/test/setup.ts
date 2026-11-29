import { useTestJwtSecret } from "@nizar-repo/route-protection/testing";
import { vi } from "vitest";

useTestJwtSecret();

// Read when src/app.ts is imported (cors.test.ts); never from a .env file.
process.env.CORS_ORIGINS = "https://localhost:3000,https://clinic.example.test";
delete process.env.TRUSTED_PROXIES;

// The patients API calls the medical-histories API through its SDK. Tests
// replace the SDK, so no request ever leaves the process.
vi.mock("@nizar-repo/medical-histories-sdk", () => import("./medicalHistoriesSdkStub"));

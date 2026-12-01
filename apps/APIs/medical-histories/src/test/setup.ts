import { useTestJwtSecret } from "@nizar-repo/route-protection/testing";
import { beforeEach, vi } from "vitest";

import { httpStub } from "./httpJsonStub";

// The only way out to another API (the auth API, when a practice links an
// account) is a recorder in every test file: nothing leaves the process.
// It answers that the account is confirmed unless a test says otherwise.
vi.mock("helpers/httpJson", () => import("test/httpJsonStub"));
beforeEach(() => httpStub.reset());

useTestJwtSecret();

// Read when src/app.ts is imported (cors.test.ts); never from a .env file.
process.env.CORS_ORIGINS = "https://localhost:3000,https://clinic.example.test";
delete process.env.TRUSTED_PROXIES;

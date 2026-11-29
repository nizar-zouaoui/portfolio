import { useTestJwtSecret } from "@nizar-repo/route-protection/testing";

useTestJwtSecret();

// Read when src/app.ts is imported (cors.test.ts); never from a .env file.
process.env.CORS_ORIGINS = "https://localhost:3000,https://clinic.example.test";
delete process.env.TRUSTED_PROXIES;

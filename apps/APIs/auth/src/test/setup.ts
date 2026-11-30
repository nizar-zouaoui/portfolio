import { useTestJwtSecret } from "@nizar-repo/route-protection/testing";

useTestJwtSecret();

// Read when src/app.ts is imported (cors.test.ts); never from a .env file.
process.env.CORS_ORIGINS = "https://localhost:3000,https://clinic.example.test";
delete process.env.TRUSTED_PROXIES;

// Every request of a test file comes from the same address (127.0.0.1), so
// the address-wide limits are raised, as in the e2e stack. The per-email
// limit keeps its default. The rate limit tests set their own values.
process.env.RATE_LIMIT_LOGIN_PER_ADDRESS = "100000";
process.env.RATE_LIMIT_SIGN_UP_PER_ADDRESS = "100000";
process.env.RATE_LIMIT_REFRESH_PER_ADDRESS = "100000";
delete process.env.RATE_LIMIT_REFRESH_WINDOW_MINUTES;
delete process.env.SESSION_LIFETIME_DAYS;
delete process.env.RATE_LIMIT_LOGIN_PER_EMAIL;
delete process.env.RATE_LIMIT_LOGIN_WINDOW_MINUTES;
delete process.env.RATE_LIMIT_SIGN_UP_WINDOW_MINUTES;

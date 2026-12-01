import { useTestJwtSecret } from "@nizar-repo/route-protection/testing";

useTestJwtSecret();

// The tests build their own configuration; nothing is read from .env.
delete process.env.SMTP_HOST;
delete process.env.SMTP_PORT;
delete process.env.SMTP_USER;
delete process.env.SMTP_PASSWORD;
delete process.env.SMTP_TLS;
delete process.env.SMTP_FROM;
// Vitest sets BASE_URL to Vite's "/" (import.meta.env.BASE_URL): not the
// site's address this API reads.
delete process.env.BASE_URL;

import { browserPreset } from "@nizar-repo/vitest-config/browser";

// The dashboard is served over HTTPS under /dashboard: Secure cookies, which
// the session code sets, are only stored by jsdom on an https URL.
export default browserPreset({
  test: {
    environmentOptions: {
      jsdom: { url: "https://localhost:3000/dashboard/" },
    },
  },
});

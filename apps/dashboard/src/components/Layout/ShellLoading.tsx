import { DashboardShell } from "@nizar-repo/ui";

/**
 * The frame while the session is being read, before the router starts:
 * the top bar (brand and theme switch; who is signed in is not known yet)
 * and the Loader in `main`. Meant for `contexts/AuthContext`, in place of
 * the full-screen Loader it shows today. Outside the router, so its brand
 * is a plain link to the dashboard's home.
 */
const ShellLoading = () => (
  <DashboardShell className="min-h-dvh" topBar={{ homeHref: "/dashboard/" }} loading />
);

export default ShellLoading;

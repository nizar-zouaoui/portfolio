"use client";

import useDashboardEntry from "hooks/useDashboardEntry";

/**
 * The home page's "Go to the dashboard" link. A signed-out visitor sees it
 * (it leads to the dashboard's sign-in, as before); a signed-in account sees
 * it only when its role opens the dashboard, so a patient and a dentist not
 * approved yet never do. While the role is being asked, nothing is shown.
 * The dashboard is a separate app behind the same gateway, not a Next route.
 */
const DashboardLink = () => {
  const entry = useDashboardEntry();
  if (entry !== "signed-out" && entry !== "allowed") return null;
  return (
    <a
      href="/dashboard"
      className="inline-block text-sm text-primary-600 hover:text-primary-500 dark:text-primary-400 dark:hover:text-primary-300 font-medium transition-colors mt-4"
    >
      Go to the dashboard
    </a>
  );
};

export default DashboardLink;

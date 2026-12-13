/** The dashboard's page titles: "{Page} - Dashboard". */
export const TITLE_SUFFIX = " - Dashboard";

/** "Patients" becomes "Patients - Dashboard"; a title that already ends so is kept. */
export const dashboardTitle = (title: string) =>
  title.endsWith(TITLE_SUFFIX) ? title : `${title}${TITLE_SUFFIX}`;

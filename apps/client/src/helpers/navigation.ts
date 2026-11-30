/**
 * A full page load of `url`: for leaving this Next app for another app on
 * the same origin (the dashboard at /dashboard), which client-side routing
 * cannot reach. Its own module, so tests can replace it.
 */
export const goTo = (url: string) => {
  window.location.assign(url);
};

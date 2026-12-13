import { useRouteError } from "react-router";

import RouteError from "components/RouteError";

/** Whether a failed load answered 404 (the act was removed meanwhile). */
const isNotFound = (error: unknown) =>
  (error as { response?: { status?: unknown } } | null)?.response?.status === 404;

/**
 * The edit act route's failure (proposal): a plain message with a way back
 * to the acts and Try again; a removed act says so.
 */
const ActRouteError = () => {
  const notFound = isNotFound(useRouteError());
  return (
    <RouteError
      title={notFound ? "This act could not be found." : "This act could not be loaded."}
      text={
        notFound
          ? "It may have been removed."
          : "Check your connection and try again. Your other acts are not affected."
      }
      backHref="/acts"
      backLabel="Back to acts"
    />
  );
};

export default ActRouteError;

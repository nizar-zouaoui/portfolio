import { Link, useRouteError } from "react-router";

import { ButtonLink, PageMessage, useIsPhone } from "@nizar-repo/ui";

import RouteError from "components/RouteError";

import { apiErrorStatus } from "helpers/generateApiMessage";

/**
 * The failure of a patient route's loader (proposal P25, flows 8.2 F8 and
 * F9, 9.2 F6): "This patient was not found" for a 404, else "{title}" with
 * "Try again" and a way back to the patient list.
 */
const PatientRouteError = ({
  title,
  patientNotFound = true,
}: {
  title: string;
  /** A 404 means the patient is gone (false where it may be another record). */
  patientNotFound?: boolean;
}) => {
  const error = useRouteError();
  const phone = useIsPhone();
  if (patientNotFound && apiErrorStatus(error) === 404)
    return (
      <PageMessage
        tone="error"
        icon="x-circle"
        headingLevel={1}
        title="This patient was not found"
        text="It may have been removed. Go back to the patient list."
        actions={
          <ButtonLink as={Link} to="/patients" variant="secondary" size={phone ? "lg" : "md"} full={phone}>
            Back to patients
          </ButtonLink>
        }
      />
    );
  return (
    <RouteError
      title={title}
      text="Check your connection, then try again."
      backHref="/patients"
      backLabel="Back to patients"
    />
  );
};

export default PatientRouteError;

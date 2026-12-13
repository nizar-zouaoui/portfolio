import { useSearchParams } from "react-router";

import { Notice, PageHeader } from "@nizar-repo/ui";
import AppointmentForm from "pages/Patients/Forms/AppointmentForm";
import FormPage from "pages/Patients/Forms/FormPage";

import { usePageCrumb } from "components/Layout/pageCrumb";
import SEOHelmet from "components/SEO";

import useAddAppointment from "./useAddAppointment";
import { appointmentsListPath } from "../appointmentPage";

/** The note of a new appointment opened from the calendar with its start (proposal P41). */
export const CALENDAR_START_NOTE =
  "Opened from the calendar: the start is filled in. You can still change it here.";

/** New appointment (boards f09-02, f09-02a; f12-07 from the calendar). */
const AddAppointment = () => {
  const { onSubmit, isLoading, acts, patient, failure } = useAddAppointment();
  // ?startsAt=<ISO>: the start proposed by the Calendar (the form checks it).
  const [params] = useSearchParams();
  const startsAt = params.get("startsAt");
  usePageCrumb(patient.fullName);
  const listPath = appointmentsListPath(patient);
  return (
    <FormPage backLabel={patient.fullName} backHref={listPath}>
      <SEOHelmet title="New appointment" description="An appointment for this patient, with its medical acts." />
      <PageHeader
        icon="calendar"
        title="New appointment"
        count="An appointment for this patient, with its medical acts."
      />
      {startsAt && <Notice tone="info">{CALENDAR_START_NOTE}</Notice>}
      {failure}
      <AppointmentForm
        acts={acts}
        loading={isLoading}
        onSubmit={onSubmit}
        initialStart={startsAt}
        description={patient.fullName}
        cancelHref={startsAt ? "/calendar" : listPath}
      />
    </FormPage>
  );
};

export default AddAppointment;

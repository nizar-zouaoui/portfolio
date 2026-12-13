import { formatDateTime, PageHeader } from "@nizar-repo/ui";
import AppointmentForm from "pages/Patients/Forms/AppointmentForm";
import FormPage from "pages/Patients/Forms/FormPage";

import { usePageCrumb } from "components/Layout/pageCrumb";
import SEOHelmet from "components/SEO";

import useEditAppointment from "./useEditAppointment";
import { appointmentsListPath } from "../appointmentPage";

/** Edit appointment (board f09-04). */
const EditAppointment = () => {
  const { defaultValues, onSubmit, isLoading, acts, patient, failure } =
    useEditAppointment();
  usePageCrumb(patient.fullName);
  const listPath = appointmentsListPath(patient);
  return (
    <FormPage backLabel={patient.fullName} backHref={listPath}>
      <SEOHelmet title="Edit appointment" description="Change the appointment's time, acts, status or payment." />
      <PageHeader
        icon="calendar"
        title="Edit appointment"
        count="Change the appointment's time, acts, status or payment."
      />
      {failure}
      <AppointmentForm
        defaultValues={defaultValues}
        loading={isLoading}
        onSubmit={onSubmit}
        acts={acts}
        title={formatDateTime(defaultValues.startsAt)}
        description={patient.fullName}
        cancelHref={listPath}
      />
    </FormPage>
  );
};

export default EditAppointment;

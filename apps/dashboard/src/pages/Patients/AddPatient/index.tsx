import { Notice, PageHeader } from "@nizar-repo/ui";

import SEOHelmet from "components/SEO";

import useAddPatient, { calendarStartLabel } from "./useAddPatient";
import FormPage from "../Forms/FormPage";
import PatientForm from "../Forms/PatientForm";

/**
 * Add patient (boards f08-04, f08-04a, f08-04b; f12-06c when opened from
 * the calendar with `?startsAt=`, proposal P41).
 */
const AddPatient = () => {
  const { onSubmit, isLoading, notice, startsAt } = useAddPatient();
  return (
    <FormPage backLabel={startsAt ? "Calendar" : "Patients"} backHref={startsAt ? "/calendar" : "/patients"}>
      <SEOHelmet title="Add patient" description="A new patient record for the practice." />
      <PageHeader
        icon="users"
        title="Add patient"
        count={startsAt ? undefined : "A new patient record for the practice."}
      />
      {startsAt && (
        <Notice tone="info" title={`Opened from the calendar: ${calendarStartLabel(startsAt)}`}>
          After you save the patient, the appointment form opens with this start. You can still change it there.
        </Notice>
      )}
      <div className="w-full max-w-content-form">
        <PatientForm
          loading={isLoading}
          onSubmit={onSubmit}
          notice={notice}
          cancelHref={startsAt ? "/calendar" : "/patients"}
        />
      </div>
    </FormPage>
  );
};

export default AddPatient;

import { PageHeader } from "@nizar-repo/ui";

import SEOHelmet from "components/SEO";

import useEditPatient from "./useEditPatient";
import FormPage from "../Forms/FormPage";
import PatientForm from "../Forms/PatientForm";

/** Edit patient (board f08-06; the field errors and duplicate notice of f08-04a and f08-04b). */
const EditPatient = () => {
  const { defaultValues, onSubmit, isLoading, notice, name } = useEditPatient();
  return (
    <FormPage backLabel="Patients" backHref="/patients">
      <SEOHelmet title="Edit patient" description="Change the patient's details." />
      <PageHeader icon="users" title="Edit patient" count="Change the patient's details." />
      <div className="w-full max-w-content-form">
        <PatientForm
          title={name}
          defaultValues={defaultValues}
          loading={isLoading}
          onSubmit={onSubmit}
          notice={notice}
        />
      </div>
    </FormPage>
  );
};

export default EditPatient;

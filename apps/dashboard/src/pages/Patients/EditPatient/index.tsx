import { PageHeader } from "@nizar-repo/ui";

import { SectionIcon } from "components/Layout/sectionIcons";

import useEditPatient from "./useEditPatient";
import PatientForm from "../Forms/PatientForm";

const EditPatient = () => {
  const { defaultValues, onSubmit, isLoading } = useEditPatient();
  return (
    <div className="content-form">
      <PageHeader
        icon={<SectionIcon.patients />}
        title="Edit patient"
        description="Change the patient's details."
      />
      <PatientForm
        defaultValues={defaultValues}
        loading={isLoading}
        onSubmit={onSubmit}
      />
    </div>
  );
};

export default EditPatient;

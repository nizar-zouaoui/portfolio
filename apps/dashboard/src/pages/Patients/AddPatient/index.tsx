import { PageHeader } from "@nizar-repo/ui";

import { SectionIcon } from "components/Layout/sectionIcons";

import useAddPatient from "./useAddPatient";
import PatientForm from "../Forms/PatientForm";

const AddPatient = () => {
  const { onSubmit, isLoading } = useAddPatient();
  return (
    <div className="content-form">
      <PageHeader
        icon={<SectionIcon.patients />}
        title="Add patient"
        description="A new patient record for the practice."
      />
      <PatientForm loading={isLoading} onSubmit={onSubmit} />
    </div>
  );
};

export default AddPatient;

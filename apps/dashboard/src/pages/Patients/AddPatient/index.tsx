import { FaUsers } from "react-icons/fa";

import { PageHeader } from "@nizar-repo/ui";

import useAddPatient from "./useAddPatient";
import PatientForm from "../Forms/PatientForm";

const AddPatient = () => {
  const { onSubmit, isLoading } = useAddPatient();
  return (
    <div className="content-form">
      <PageHeader
        icon={<FaUsers />}
        title="Add patient"
        description="A new patient record for the practice."
      />
      <PatientForm loading={isLoading} onSubmit={onSubmit} />
    </div>
  );
};

export default AddPatient;

import { FaNotesMedical } from "react-icons/fa";

import { PageHeader } from "@nizar-repo/ui";
import AppointmentForm from "pages/Patients/Forms/AppointmentForm";

import useEditAppointment from "./useEditAppointment";

const EditAppointment = () => {
  const { defaultValues, onSubmit, isLoading, acts } = useEditAppointment();
  return (
    <div className="content-form">
      <PageHeader
        icon={<FaNotesMedical />}
        title="Edit appointment"
        description="Change the appointment's time, acts, status or payment."
      />
      <AppointmentForm
        defaultValues={defaultValues}
        loading={isLoading}
        onSubmit={onSubmit}
        acts={acts}
      />
    </div>
  );
};

export default EditAppointment;

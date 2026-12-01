import { FaNotesMedical } from "react-icons/fa";
import { useSearchParams } from "react-router";

import { PageHeader } from "@nizar-repo/ui";
import AppointmentForm from "pages/Patients/Forms/AppointmentForm";

import useAddAppointment from "./useAddAppointment";

const AddAppointment = () => {
  const { onSubmit, isLoading, acts } = useAddAppointment();
  // ?startsAt=<ISO>: the start proposed by the Calendar (the form checks it).
  const [params] = useSearchParams();
  return (
    <div className="content-form">
      <PageHeader
        icon={<FaNotesMedical />}
        title="New appointment"
        description="An appointment for this patient, with its medical acts."
      />
      <AppointmentForm
        acts={acts}
        loading={isLoading}
        onSubmit={onSubmit}
        initialStart={params.get("startsAt")}
      />
    </div>
  );
};

export default AddAppointment;

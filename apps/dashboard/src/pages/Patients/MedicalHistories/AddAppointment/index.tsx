import { FaNotesMedical } from "react-icons/fa";
import { useSearchParams } from "react-router";

import usePageHeaderInit from "contexts/PageHeaderContext/usePageHeaderInit";
import AppointmentForm from "pages/Patients/Forms/AppointmentForm";

import useAddAppointment from "./useAddAppointment";

const AddAppointment = () => {
  const { onSubmit, isLoading, acts } = useAddAppointment();
  // ?startsAt=<ISO>: the start proposed by the Calendar (the form checks it).
  const [params] = useSearchParams();
  usePageHeaderInit({
    title: "Create New Appointment",
    description:
      "Create New Appointment page is destined to create a new appointment.",
    icon: <FaNotesMedical />,
  });
  return (
    <div className="w-2/3 lg:w-1/2 mx-auto my-8">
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

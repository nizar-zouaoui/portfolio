import { useNavigate } from "react-router";

import { AppointmentJson } from "@nizar-repo/medical-histories-types";
import useToastContext from "@nizar-repo/toast/Context/useToastContext";
import { useMutation, useQueryClient } from "@tanstack/react-query";
import { EditAppointmentType } from "pages/Patients/Forms/AppointmentForm/useAppointmentForm";
import Api from "sdks";

import {
  AppointmentPageData,
  useAppointmentPageData,
  useSaveFailure,
} from "../appointmentPage";

const useEditAppointment = () => {
  const { appointment, acts, patient } = useAppointmentPageData<
    AppointmentPageData & { appointment: AppointmentJson }
  >();

  const queryClient = useQueryClient();
  const navigate = useNavigate();
  const { toast } = useToastContext();
  const saveFailure = useSaveFailure();
  const { mutate: updateAppointment, isPending: isLoading } = useMutation({
    // The form sends only what changed, the start and end as dates.
    mutationFn: async (body: EditAppointmentType) => {
      await Api.medicalHistoriesSDK.updateAppointmentData({
        params: { id: appointment._id },
        body,
      });
    },
    onMutate: () => saveFailure.clear(),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["appointments"] });
      navigate(-1);
      toast({
        type: "success",
        message: "Successfully updated the appointment",
        timer: 2000,
      });
    },
    onError: saveFailure.onError,
  });

  return {
    defaultValues: appointment,
    onSubmit: (data: EditAppointmentType) => updateAppointment(data),
    isLoading,
    acts,
    patient,
    failure: saveFailure.failure,
  };
};

export default useEditAppointment;

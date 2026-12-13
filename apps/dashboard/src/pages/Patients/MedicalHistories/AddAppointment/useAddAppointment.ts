import { useNavigate, useParams } from "react-router";

import useToastContext from "@nizar-repo/toast/Context/useToastContext";
import { useMutation, useQueryClient } from "@tanstack/react-query";
import {
  AddAppointmentType,
  EditAppointmentType,
} from "pages/Patients/Forms/AppointmentForm/useAppointmentForm";
import Api from "sdks";

import {
  AppointmentPageData,
  useAppointmentPageData,
  useSaveFailure,
} from "../appointmentPage";

const useAddAppointment = () => {
  const queryClient = useQueryClient();
  const { medicalHistoryId } = useParams<"medicalHistoryId">();
  const navigate = useNavigate();
  const { toast } = useToastContext();
  const saveFailure = useSaveFailure();
  const { mutate: addAppointment, isPending: isLoading } = useMutation({
    // The form already sends the start and end as dates.
    mutationFn: async (body: AddAppointmentType) => {
      await Api.medicalHistoriesSDK.addAppointmentData({
        body,
        params: {
          medicalHistoryId: medicalHistoryId!,
        },
      });
    },
    onMutate: () => saveFailure.clear(),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["appointments"] });
      navigate(-1);
      toast({
        type: "success",
        message: "Successfully added the appointment",
        timer: 2000,
      });
    },
    onError: saveFailure.onError,
  });

  const { acts, patient } = useAppointmentPageData<AppointmentPageData>();
  return {
    onSubmit: (data: AddAppointmentType | EditAppointmentType) =>
      addAppointment(data as AddAppointmentType),
    isLoading,
    acts,
    patient,
    failure: saveFailure.failure,
  };
};

export default useAddAppointment;

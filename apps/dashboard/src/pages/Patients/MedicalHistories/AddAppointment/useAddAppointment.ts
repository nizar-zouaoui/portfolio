import { useLoaderData, useNavigate, useParams } from "react-router";

import { LeanActDocument } from "@nizar-repo/medical-histories-types";
import { PaginatedResult } from "@nizar-repo/shared-types/PaginationTypes";
import useToastContext from "@nizar-repo/toast/Context/useToastContext";
import { useMutation, useQueryClient } from "@tanstack/react-query";
import {
  AddAppointmentType,
  EditAppointmentType,
} from "pages/Patients/Forms/AppointmentForm/useAppointmentForm";
import Api from "sdks";

import generateApiMessage from "helpers/generateApiMessage";

const useAddAppointment = () => {
  const queryClient = useQueryClient();
  const { medicalHistoryId } = useParams<"medicalHistoryId">();
  const navigate = useNavigate();
  const { toast } = useToastContext();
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
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["appointments"] });
      navigate(-1);
      toast({
        type: "success",
        message: "Successfully added the appointment",
        timer: 2000,
      });
    },
    onError: (error) => {
      toast({
        type: "error",
        message: generateApiMessage(error),
        timer: 2000,
      });
    },
  });

  const { acts } = useLoaderData() as {
    acts: PaginatedResult<LeanActDocument>;
  };
  return {
    onSubmit: (data: AddAppointmentType | EditAppointmentType) =>
      addAppointment(data as AddAppointmentType),
    isLoading,
    acts,
  };
};

export default useAddAppointment;

import { useNavigate } from "react-router";

import { ActRouteTypes } from "@nizar-repo/medical-histories-types";
import useToastContext from "@nizar-repo/toast/Context/useToastContext";
import { useMutation, useQueryClient } from "@tanstack/react-query";
import Api from "sdks";

import generateApiMessage from "helpers/generateApiMessage";
export type AddActProps = ActRouteTypes["/acts/"]["POST"]["body"];

const useAddAct = () => {
  const queryClient = useQueryClient();
  const navigate = useNavigate();
  const { toast } = useToastContext();
  const {
    mutate: addAct,
    isPending: isLoading,
    error,
  } = useMutation({
    mutationFn: async (data: AddActProps) => {
      await Api.medicalHistoriesSDK.addAct({
        body: data,
      });
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["acts"] });
      navigate(-1);
      toast({
        type: "success",
        message: "Successfully added the act",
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
  return {
    onSubmit: (data: AddActProps) => addAct(data),
    isLoading,
    error,
  };
};

export default useAddAct;

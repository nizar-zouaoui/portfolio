import { useNavigate } from "react-router";

import { ActRouteTypes } from "@nizar-repo/medical-histories-types";
import useToastContext from "@nizar-repo/toast/Context/useToastContext";
import { useMutation, useQueryClient } from "@tanstack/react-query";
import Api from "sdks";

import { saveFailedToast } from "../saveActToast";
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
      navigate("/acts");
      toast({ type: "success", message: "Successfully added the act" });
    },
    onError: (error) => {
      const failed = saveFailedToast(error);
      if (failed) toast(failed);
    },
  });
  return {
    onSubmit: (data: AddActProps) => addAct(data),
    isLoading,
    error,
  };
};

export default useAddAct;

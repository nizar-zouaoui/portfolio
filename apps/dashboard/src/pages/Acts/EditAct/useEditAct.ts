import { useLoaderData, useNavigate } from "react-router";

import {
  ActJson,
  ActRouteTypes,
} from "@nizar-repo/medical-histories-types";
import useToastContext from "@nizar-repo/toast/Context/useToastContext";
import { useMutation, useQueryClient } from "@tanstack/react-query";
import Api from "sdks";

import { saveFailedToast } from "../saveActToast";

type EditActType = ActRouteTypes["/acts/:id"]["PATCH"]["body"];

const useEditAct = () => {
  const { act } = useLoaderData() as {
    act: ActJson;
  };

  const queryClient = useQueryClient();
  const navigate = useNavigate();
  const { toast } = useToastContext();
  const {
    mutate: addAct,
    isPending: isLoading,
    error,
  } = useMutation({
    mutationFn: async (data: EditActType) => {
      await Api.medicalHistoriesSDK.updateAct({
        params: { id: act._id },
        body: data,
      });
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["acts"] });
      navigate("/acts");
      toast({ type: "success", message: "Successfully updated the act" });
    },
    onError: (error) => {
      const failed = saveFailedToast(error);
      if (failed) toast(failed);
    },
  });

  return {
    defaultValues: act,
    onSubmit: (data: EditActType) => addAct(data),
    isLoading,
    error,
  };
};

export default useEditAct;

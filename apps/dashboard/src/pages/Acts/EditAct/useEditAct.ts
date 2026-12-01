import { useLoaderData, useNavigate } from "react-router";

import {
  ActRouteTypes,
  LeanActDocument,
} from "@nizar-repo/medical-histories-types";
import useToastContext from "@nizar-repo/toast/Context/useToastContext";
import { useMutation, useQueryClient } from "@tanstack/react-query";
import Api from "sdks";

import generateApiMessage from "helpers/generateApiMessage";

type EditActType = ActRouteTypes["/acts/:id"]["PATCH"]["body"];

const useEditAct = () => {
  const { act } = useLoaderData() as {
    act: LeanActDocument;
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
        params: { id: act._id.toString() },
        body: data,
      });
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["acts"] });
      navigate(-1);
      toast({
        type: "success",
        message: "Successfully updated the act",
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
    defaultValues: act,
    onSubmit: (data: EditActType) => addAct(data),
    isLoading,
    error,
  };
};

export default useEditAct;

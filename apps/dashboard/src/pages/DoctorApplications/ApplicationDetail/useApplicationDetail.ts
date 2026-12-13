import { useState } from "react";
import { useForm } from "react-hook-form";
import { useParams } from "react-router";

import useToastContext from "@nizar-repo/toast/Context/useToastContext";
import { useConfirm } from "@nizar-repo/ui";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import Api from "sdks";

import generateApiMessage from "helpers/generateApiMessage";

import { APPLICATIONS_QUERY_KEY } from "../ApplicationsList/useApplicationsList";

export type RejectFormValues = { reason: string };

/** One application, with approve (also the retry of a failed grant) and reject. */
const useApplicationDetail = () => {
  const { id = "" } = useParams();
  const queryClient = useQueryClient();
  const { toast } = useToastContext();
  const confirm = useConfirm();
  const rejectForm = useForm<RejectFormValues>({
    defaultValues: { reason: "" },
  });
  /** The reject dialog (it asks for the reason and confirms). */
  const [rejectOpen, setRejectOpen] = useState(false);

  const queryKey = [...APPLICATIONS_QUERY_KEY, "one", id];
  const {
    data: application,
    isPending: isLoading,
    isError: loadFailed,
  } = useQuery({
    queryKey,
    queryFn: () => Api.practicesSDK.getApplicationById({ params: { id } }),
    refetchOnWindowFocus: false,
    retry: false,
  });

  const refresh = () =>
    queryClient.invalidateQueries({ queryKey: APPLICATIONS_QUERY_KEY });

  const approveMutation = useMutation({
    mutationFn: () => Api.practicesSDK.approveApplication({ params: { id } }),
    onSuccess: (approved) => {
      queryClient.setQueryData(queryKey, approved);
      refresh();
      toast({
        type: "success",
        message: "Application approved: the practice is ready",
        timer: 2000,
      });
    },
    onError: (error) => {
      // A failed role grant leaves the application approved: show that state.
      refresh();
      toast({ type: "error", message: generateApiMessage(error), timer: 4000 });
    },
  });

  const rejectMutation = useMutation({
    mutationFn: ({ reason }: RejectFormValues) =>
      Api.practicesSDK.rejectApplication({
        params: { id },
        body: { reason: reason.trim() },
      }),
    onSuccess: (rejected) => {
      queryClient.setQueryData(queryKey, rejected);
      refresh();
      rejectForm.reset({ reason: "" });
      setRejectOpen(false);
      toast({ type: "success", message: "Application rejected", timer: 2000 });
    },
    onError: (error) => {
      // The page shows the application's new state (already decided).
      setRejectOpen(false);
      refresh();
      toast({ type: "error", message: generateApiMessage(error), timer: 4000 });
    },
  });

  /** Approves after the administrator confirmed what it does. */
  const approve = async () => {
    if (!application) return;
    if (
      await confirm({
        title: "Approve this application?",
        message: `Approve the application of "${application.practiceName}"? This creates the practice and makes ${application.applicantEmail} its doctor.`,
        confirmLabel: "Approve",
      })
    )
      approveMutation.mutate();
  };

  /** Retries the role grant of an approved application; no confirmation needed. */
  const retry = () => approveMutation.mutate();

  const onReject = rejectForm.handleSubmit((values) =>
    rejectMutation.mutate(values),
  );

  return {
    application,
    isLoading,
    loadFailed,
    approve,
    retry,
    rejectForm,
    onReject,
    rejectOpen,
    openReject: () => setRejectOpen(true),
    closeReject: () => {
      setRejectOpen(false);
      rejectForm.clearErrors();
    },
    isRejecting: rejectMutation.isPending,
    isApproving: approveMutation.isPending,
    isBusy: approveMutation.isPending || rejectMutation.isPending,
  };
};

export default useApplicationDetail;

import { useEffect } from "react";
import { useForm } from "react-hook-form";

import {
  PracticeJson,
  PracticeMineUpdateBody,
} from "@nizar-repo/practices-types";
import useToastContext from "@nizar-repo/toast/Context/useToastContext";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import Api from "sdks";

import generateApiMessage from "helpers/generateApiMessage";

/** The form's fields: every value is text, "" means none. */
export type MyPracticeFormValues = {
  name: string;
  phoneNumber: string;
  address: {
    street: string;
    postalCode: string;
    city: string;
    country: string;
  };
};

export const MY_PRACTICE_QUERY_KEY = ["practices", "mine"] as const;

export const toFormValues = (
  practice?: PracticeJson,
): MyPracticeFormValues => ({
  name: practice?.name ?? "",
  phoneNumber: practice?.phoneNumber ?? "",
  address: {
    street: practice?.address?.street ?? "",
    postalCode: practice?.address?.postalCode ?? "",
    city: practice?.address?.city ?? "",
    country: practice?.address?.country ?? "",
  },
});

/**
 * The body PATCH /practices/mine gets: the name (trimmed), the phone number
 * and every address part, trimmed; an empty value removes it on the API.
 */
export const toUpdateBody = (
  values: MyPracticeFormValues,
): PracticeMineUpdateBody => ({
  name: values.name.trim(),
  phoneNumber: values.phoneNumber.trim(),
  address: {
    street: values.address.street.trim(),
    postalCode: values.address.postalCode.trim(),
    city: values.address.city.trim(),
    country: values.address.country.trim(),
  },
});

/** An API answer 404 (an axios error carries the response). */
const isNotFound = (error: unknown) =>
  (error as { response?: { status?: number } } | null)?.response?.status ===
  404;

const useMyPractice = () => {
  const queryClient = useQueryClient();
  const { toast } = useToastContext();

  const {
    data: practice,
    isPending: isLoading,
    error,
    refetch,
  } = useQuery({
    queryKey: MY_PRACTICE_QUERY_KEY,
    queryFn: () => Api.practicesSDK.getMyPractice(),
    refetchOnWindowFocus: false,
    retry: false,
  });

  const formMethods = useForm<MyPracticeFormValues>({
    defaultValues: toFormValues(),
  });
  const { reset } = formMethods;
  useEffect(() => {
    if (practice) reset(toFormValues(practice));
  }, [practice, reset]);

  const { mutate, isPending: isSaving } = useMutation({
    mutationFn: (values: MyPracticeFormValues) =>
      Api.practicesSDK.updateMyPractice({ body: toUpdateBody(values) }),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["practices"] });
      toast({
        type: "success",
        message: "Practice saved",
        timer: 2000,
      });
    },
    onError: (mutationError) => {
      toast({
        type: "error",
        message: generateApiMessage(mutationError),
        timer: 2000,
      });
    },
  });

  return {
    practice,
    isLoading,
    /** The account is in no practice, or its practice no longer exists. */
    hasNoPractice: isNotFound(error),
    loadFailed: !!error && !isNotFound(error),
    /** Asks again after a failed load ("Try again"). */
    retry: () => void refetch(),
    formMethods,
    onSubmit: formMethods.handleSubmit((values) => mutate(values)),
    isSaving,
  };
};

export default useMyPractice;

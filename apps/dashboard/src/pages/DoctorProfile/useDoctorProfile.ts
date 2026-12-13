import { useEffect } from "react";
import { useForm } from "react-hook-form";

import {
  DoctorProfileJson,
  DoctorProfileMineBody,
} from "@nizar-repo/practices-types";
import useToastContext from "@nizar-repo/toast/Context/useToastContext";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import Api from "sdks";

import generateApiMessage from "helpers/generateApiMessage";

/** The form's fields; "" means none for title and bio. */
export type DoctorProfileFormValues = {
  displayName: string;
  title: string;
  specialities: string[];
  languages: string[];
  bio: string;
  isListed: boolean;
};

export const DOCTOR_PROFILE_QUERY_KEY = ["doctor-profiles", "mine"] as const;

/** The form fields the API may name in a 422. */
export const PROFILE_FIELDS = [
  "displayName",
  "title",
  "specialities",
  "languages",
  "bio",
  "isListed",
] as const satisfies readonly (keyof DoctorProfileFormValues)[];

export const toFormValues = (
  profile?: DoctorProfileJson,
): DoctorProfileFormValues => ({
  displayName: profile?.displayName ?? "",
  title: profile?.title ?? "",
  specialities: [...(profile?.specialities ?? [])],
  languages: [...(profile?.languages ?? [])],
  bio: profile?.bio ?? "",
  isListed: profile?.isListed ?? false,
});

/**
 * The body PUT /doctor-profiles/mine gets: every field, texts trimmed; an
 * empty title or bio clears it on the API.
 */
export const toSaveBody = (
  values: DoctorProfileFormValues,
): DoctorProfileMineBody => ({
  displayName: values.displayName.trim(),
  title: values.title.trim(),
  specialities: values.specialities,
  languages: values.languages,
  bio: values.bio.trim(),
  isListed: values.isListed,
});

/** The field errors of an API 422, keyed by the form field they belong to. */
export const apiFieldErrors = (error: unknown) => {
  const fields =
    (
      error as {
        response?: { data?: { fields?: { path?: string; msg?: string }[] } };
      } | null
    )?.response?.data?.fields ?? [];
  if (!Array.isArray(fields)) return [];
  return fields.flatMap(({ path, msg }) => {
    // "specialities[2]" belongs to "specialities".
    const name = String(path ?? "").replace(/\[\d+\]$/, "");
    return (PROFILE_FIELDS as readonly string[]).includes(name)
      ? [
          {
            name: name as (typeof PROFILE_FIELDS)[number],
            message: String(msg ?? "Invalid value"),
          },
        ]
      : [];
  });
};

const isNotFound = (error: unknown) =>
  (error as { response?: { status?: number } } | null)?.response?.status ===
  404;

const useDoctorProfile = ({ enabled }: { enabled: boolean }) => {
  const queryClient = useQueryClient();
  const { toast } = useToastContext();

  const {
    data: profile,
    isPending,
    error,
    refetch,
  } = useQuery({
    queryKey: DOCTOR_PROFILE_QUERY_KEY,
    queryFn: () => Api.practicesSDK.getMyDoctorProfile(),
    refetchOnWindowFocus: false,
    retry: false,
    enabled,
  });

  const formMethods = useForm<DoctorProfileFormValues>({
    defaultValues: toFormValues(),
  });
  const { reset, setError } = formMethods;
  useEffect(() => {
    if (profile) reset(toFormValues(profile));
  }, [profile, reset]);

  const { mutate, isPending: isSaving } = useMutation({
    mutationFn: (values: DoctorProfileFormValues) =>
      Api.practicesSDK.saveMyDoctorProfile({ body: toSaveBody(values) }),
    onSuccess: (saved) => {
      queryClient.setQueryData(DOCTOR_PROFILE_QUERY_KEY, saved);
      toast({ type: "success", message: "Profile saved", timer: 2000 });
    },
    onError: (mutationError) => {
      // The API's validation errors go on their fields, as well as in the toast.
      for (const { name, message } of apiFieldErrors(mutationError))
        setError(name, { type: "server", message });
      toast({
        type: "error",
        message: generateApiMessage(mutationError),
        timer: 4000,
      });
    },
  });

  return {
    profile,
    /** No profile yet: the form starts empty and the first save creates it. */
    isNew: isNotFound(error),
    isLoading: enabled && isPending && !error,
    loadFailed: !!error && !isNotFound(error),
    /** Asks again after a failed load ("Try again"). */
    retry: () => void refetch(),
    formMethods,
    onSubmit: formMethods.handleSubmit((values) => mutate(values)),
    isSaving,
  };
};

export default useDoctorProfile;

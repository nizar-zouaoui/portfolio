import { useEffect, useState } from "react";

import {
  IAvailabilityExceptionBody,
  IBookingSettingsBody,
} from "@nizar-repo/medical-histories-types";
import useToastContext from "@nizar-repo/toast/Context/useToastContext";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import Api from "sdks";

import generateApiMessage from "helpers/generateApiMessage";

import {
  apiRangeErrors,
  checkWeek,
  toRules,
  toWeekForm,
  WeekForm,
} from "./availabilityOptions";

export const BOOKING_SETTINGS_QUERY_KEY = ["booking-settings"] as const;
export const MY_AVAILABILITY_QUERY_KEY = ["availability", "mine"] as const;
export const MY_EXCEPTIONS_QUERY_KEY = [
  "availability",
  "mine",
  "exceptions",
] as const;

/** The practice's booking settings (the defaults before the first save). */
export const useBookingSettingsQuery = (enabled: boolean) =>
  useQuery({
    queryKey: BOOKING_SETTINGS_QUERY_KEY,
    queryFn: () => Api.medicalHistoriesSDK.getBookingSettings(),
    refetchOnWindowFocus: false,
    enabled,
  });

export const useSaveBookingSettings = (
  onFieldErrors: (error: unknown) => void,
) => {
  const queryClient = useQueryClient();
  const { toast } = useToastContext();
  return useMutation({
    mutationFn: (body: IBookingSettingsBody) =>
      Api.medicalHistoriesSDK.saveBookingSettings({ body }),
    onSuccess: (saved) => {
      queryClient.setQueryData(BOOKING_SETTINGS_QUERY_KEY, saved);
      toast({
        type: "success",
        message: "Booking settings saved",
        timer: 2000,
      });
    },
    onError: (error) => {
      onFieldErrors(error);
      toast({ type: "error", message: generateApiMessage(error), timer: 4000 });
    },
  });
};

/** The caller's week, edited as a whole and saved in one request. */
export const useWeek = (enabled: boolean) => {
  const queryClient = useQueryClient();
  const { toast } = useToastContext();
  const query = useQuery({
    queryKey: MY_AVAILABILITY_QUERY_KEY,
    queryFn: () => Api.medicalHistoriesSDK.getMyAvailability(),
    refetchOnWindowFocus: false,
    enabled,
  });
  const [week, setWeek] = useState<WeekForm>(() => toWeekForm());
  const [errors, setErrors] = useState<Record<string, string>>({});
  useEffect(() => {
    if (query.data) setWeek(toWeekForm(query.data.rules));
  }, [query.data]);

  const { rules, origin } = toRules(week);
  const mutation = useMutation({
    mutationFn: () =>
      Api.medicalHistoriesSDK.saveMyAvailability({ body: { rules } }),
    onSuccess: (saved) => {
      queryClient.setQueryData(MY_AVAILABILITY_QUERY_KEY, saved);
      toast({ type: "success", message: "Working hours saved", timer: 2000 });
    },
    onError: (error) => {
      setErrors(apiRangeErrors(error, origin));
      toast({ type: "error", message: generateApiMessage(error), timer: 4000 });
    },
  });

  const save = () => {
    const found = checkWeek(week);
    setErrors(found);
    if (Object.keys(found).length === 0) mutation.mutate();
  };

  return {
    week,
    setWeek: (next: WeekForm) => {
      setWeek(next);
      setErrors({});
    },
    errors,
    save,
    isSaving: mutation.isPending,
    isLoading: enabled && query.isPending,
    loadFailed: !!query.error,
    /** Asks again after a failed load ("Try again"). */
    retry: () => void query.refetch(),
  };
};

/** The caller's closed periods: list, add, remove. */
export const useClosedDays = (enabled: boolean) => {
  const queryClient = useQueryClient();
  const { toast } = useToastContext();
  const query = useQuery({
    queryKey: MY_EXCEPTIONS_QUERY_KEY,
    queryFn: () => Api.medicalHistoriesSDK.getMyAvailabilityExceptions(),
    refetchOnWindowFocus: false,
    enabled,
  });
  const refresh = () =>
    queryClient.invalidateQueries({ queryKey: MY_EXCEPTIONS_QUERY_KEY });

  const add = useMutation({
    mutationFn: (body: IAvailabilityExceptionBody) =>
      Api.medicalHistoriesSDK.addAvailabilityException({ body }),
    onSuccess: () => {
      refresh();
      toast({ type: "success", message: "Closed period added", timer: 2000 });
    },
    onError: (error) =>
      toast({ type: "error", message: generateApiMessage(error), timer: 4000 }),
  });
  const remove = useMutation({
    mutationFn: (id: string) =>
      Api.medicalHistoriesSDK.deleteAvailabilityException({ params: { id } }),
    onSuccess: () => {
      refresh();
      toast({ type: "success", message: "Closed period removed", timer: 2000 });
    },
    onError: (error) =>
      toast({ type: "error", message: generateApiMessage(error), timer: 4000 }),
  });

  return {
    exceptions: query.data ?? [],
    isLoading: enabled && query.isPending,
    add,
    remove,
  };
};

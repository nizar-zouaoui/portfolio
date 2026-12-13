import { useNavigate, useSearchParams } from "react-router";

import { PatientJson } from "@nizar-repo/patients-types";
import useToastContext from "@nizar-repo/toast/Context/useToastContext";
import { formatDateWithWeekday, formatTime } from "@nizar-repo/ui";
import { useMutation, useQueryClient } from "@tanstack/react-query";
import Api from "sdks";

import usePatientSaveNotice from "../Forms/PatientForm/saveNotice";
import { AddPatientType } from "../Forms/PatientForm/usePatientForm";

/** A valid ISO date-time from `?startsAt=`, else null. */
export const startFromParams = (params: URLSearchParams): Date | null => {
  const value = params.get("startsAt");
  if (!value) return null;
  const date = new Date(value);
  return Number.isNaN(date.getTime()) ? null : date;
};

/** "Thu 17 Dec 2026 at 11:00": the start kept from the calendar. */
export const calendarStartLabel = (start: Date) =>
  `${formatDateWithWeekday(start)} at ${formatTime(start)}`;

/** The day of a stored birth date or a form's "YYYY-MM-DD". */
const dayOf = (value: string) => value.slice(0, 10);

/**
 * The patient just saved, found again by its name (the API answers the
 * creation with "OK", not the record): same name, phone and birth date.
 */
export const findSavedPatient = async (
  saved: AddPatientType,
): Promise<PatientJson | undefined> => {
  const result = await Api.patientsSDK.getPatientData({
    query: { keyword: saved.fullName, page: 1, limit: 100 },
  });
  return result.items.find(
    (patient) =>
      patient.fullName === saved.fullName &&
      patient.phoneNumber === saved.phoneNumber &&
      dayOf(patient.birthDate) === dayOf(saved.birthDate),
  );
};

/** The new appointment form of a patient, its start given. */
export const newAppointmentPath = (patient: PatientJson, start: Date) =>
  `/patients/${patient._id}/medical-histories/${patient.medicalHistoryId}/appointments/add?startsAt=${encodeURIComponent(
    start.toISOString(),
  )}`;

const useAddPatient = () => {
  const queryClient = useQueryClient();
  const navigate = useNavigate();
  const [params] = useSearchParams();
  // Opened from the calendar's "Add patient" (proposal P41): the start is kept.
  const startsAt = startFromParams(params);
  const { toast } = useToastContext();
  const saveNotice = usePatientSaveNotice();
  const { mutate: addPatient, isPending: isLoading } = useMutation({
    mutationFn: async (data: AddPatientType) => {
      await Api.patientsSDK.addPatientData({
        body: { ...data, birthDate: new Date(data.birthDate) },
      });
      return startsAt ? findSavedPatient(data) : undefined;
    },
    onMutate: () => saveNotice.clear(),
    onSuccess: (saved) => {
      queryClient.invalidateQueries({ queryKey: ["patients"] });
      toast({
        type: "success",
        message: "Successfully added the patient",
        timer: 2000,
      });
      // From the calendar: on to the new patient's appointment form, with
      // the start that was picked (board f12-07). The add page leaves the
      // history, so going back from that form returns to the calendar.
      if (startsAt && saved) {
        navigate(newAppointmentPath(saved, startsAt), { replace: true });
        return;
      }
      navigate(-1);
    },
    onError: saveNotice.onError,
  });
  return {
    onSubmit: (data: AddPatientType) => addPatient(data),
    isLoading,
    notice: saveNotice.notice,
    startsAt,
  };
};

export default useAddPatient;

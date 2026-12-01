import { FormEvent, useId, useState } from "react";
import { Link, useNavigate } from "react-router";

import { Button, Field, TextField } from "@nizar-repo/ui";
import { useQuery } from "@tanstack/react-query";
import Api from "sdks";

import CalendarDialog from "./CalendarDialog";
import { newAppointmentPath, PATIENT_SEARCH_LIMIT } from "./calendarText";
import { dayLabel, localDateOf, timeOf } from "./calendarTime";

/**
 * Starts a new appointment at `startsAt`: the dentist searches the practice's
 * patients by name and picks one, and lands in that patient's existing
 * "Schedule New Appointment" form with the start filled in (the form checks
 * everything as usual). With no patient found, "Add New Patient" leads to
 * the existing form for a new patient.
 */
const NewAppointmentDialog = ({
  startsAt,
  timeZone,
  onClose,
}: {
  startsAt: number;
  timeZone: string;
  onClose: () => void;
}) => {
  const navigate = useNavigate();
  const searchId = useId();
  const [keyword, setKeyword] = useState("");
  const [searched, setSearched] = useState("");

  const search = useQuery({
    queryKey: ["calendar-patient-search", searched],
    queryFn: () =>
      Api.patientsSDK.getPatientData({
        query: { keyword: searched, limit: PATIENT_SEARCH_LIMIT },
      }),
    enabled: searched.length > 0,
    refetchOnWindowFocus: false,
  });
  const patients = (search.data?.items ?? []).map((patient) => ({
    _id: patient._id.toString(),
    fullName: patient.fullName,
    medicalHistoryId: patient.medicalHistoryId,
  }));

  const onSearch = (event: FormEvent) => {
    event.preventDefault();
    setSearched(keyword.trim());
  };

  const when = `${dayLabel(localDateOf(startsAt, timeZone))} at ${timeOf(startsAt, timeZone)}`;

  return (
    <CalendarDialog title="New appointment" onClose={onClose}>
      <p>
        Starts on <strong>{when}</strong> ({timeZone}). Choose the patient; the
        appointment form opens with this start, and you can still change it
        there.
      </p>
      <form
        onSubmit={onSearch}
        noValidate
        className="flex items-end gap-2"
        role="search"
      >
        <Field
          id={searchId}
          label="Search the practice's patients by name"
          className="flex-1"
        >
          <TextField
            id={searchId}
            type="search"
            data-autofocus
            value={keyword}
            maxLength={100}
            onChange={(event) => setKeyword(event.target.value)}
          />
        </Field>
        <Button type="submit" variant="outline" size="md">
          Search
        </Button>
      </form>

      {search.isFetching && <p>Searching...</p>}
      {search.isError && (
        <p role="alert" className="text-error-600 dark:text-error-400">
          The patients could not be searched.
        </p>
      )}
      {search.data && patients.length === 0 && (
        <p>
          No patient found.{" "}
          <Link
            to="/patients/add"
            className="font-medium text-primary-600 dark:text-primary-400"
          >
            Add New Patient
          </Link>
        </p>
      )}
      {patients.length > 0 && (
        <ul aria-label="Patients found" className="space-y-2">
          {patients.map((patient) => (
            <li key={patient._id}>
              <Button
                type="button"
                variant="outline"
                size="sm"
                className="w-full justify-start"
                aria-label={`Choose ${patient.fullName}`}
                onClick={() => navigate(newAppointmentPath(patient, startsAt))}
              >
                {patient.fullName}
              </Button>
            </li>
          ))}
        </ul>
      )}
    </CalendarDialog>
  );
};

export default NewAppointmentDialog;

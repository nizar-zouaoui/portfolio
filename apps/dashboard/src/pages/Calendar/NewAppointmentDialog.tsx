import { FormEvent, useId, useState } from "react";
import { Link, useNavigate } from "react-router";

import {
  Button,
  ButtonLink,
  Dialog,
  DialogMeta,
  EmptyState,
  Field,
  FormInline,
  Notice,
  PickList,
  PickListButton,
  SearchInput,
  useIsPhone,
} from "@nizar-repo/ui";
import { useQuery } from "@tanstack/react-query";
import Api from "sdks";

import {
  addPatientPath,
  newAppointmentPath,
  PATIENT_SEARCH_LIMIT,
  startText,
} from "./calendarText";
import { formatBirthDate } from "../OnlineBookings/bookingFormat";

/**
 * Starts a new appointment at `startsAt`: the dentist searches the practice's
 * patients by name and picks one, and lands in that patient's existing
 * "New appointment" form with the start filled in (the form checks
 * everything as usual). A start outside the working hours is said, and the
 * dentist can go on. With no patient found, "Add patient" leads to the form
 * for a new patient and keeps the start.
 */
const NewAppointmentDialog = ({
  startsAt,
  timeZone,
  outsideHours = false,
  onClose,
}: {
  startsAt: number;
  timeZone: string;
  outsideHours?: boolean;
  onClose: () => void;
}) => {
  const phone = useIsPhone();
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
  const patients = search.data?.items ?? [];

  const onSearch = (event: FormEvent) => {
    event.preventDefault();
    setSearched(keyword.trim());
  };

  const start = startText(startsAt, timeZone);

  return (
    <Dialog
      title="New appointment"
      onClose={onClose}
      footer={
        <Button
          type="button"
          variant="secondary"
          size={phone ? "lg" : "md"}
          full={phone}
          onClick={onClose}
        >
          Cancel
        </Button>
      }
    >
      <div className="flex flex-col gap-4">
        <DialogMeta>
          Starts on {start} ({timeZone}).
        </DialogMeta>
        {outsideHours && (
          <Notice tone="warning" title="This time is outside your working hours.">
            You can still go on: choose the patient and the appointment form
            opens with this start.
          </Notice>
        )}
        <p>
          Choose the patient; the appointment form opens with this start, and
          you can still change it there.
        </p>
        <form onSubmit={onSearch} noValidate>
          <Field id={searchId} label="Search the practice's patients by name">
            <FormInline>
              <SearchInput
                id={searchId}
                labelledByField
                data-autofocus
                variant={phone ? "lg" : "default"}
                value={keyword}
                maxLength={100}
                onValueChange={setKeyword}
              />
              <Button type="submit" variant="secondary" size={phone ? "lg" : "md"}>
                Search
              </Button>
            </FormInline>
          </Field>
        </form>

        {search.isError ? (
          <Notice tone="error" role="alert" title="The patients could not be searched." />
        ) : search.isFetching ? (
          <PickList loading="Searching..." />
        ) : (
          search.data &&
          (patients.length > 0 ? (
            <PickList label="Patients found">
              {patients.map((patient) => (
                <PickListButton
                  key={patient._id}
                  name={patient.fullName}
                  meta={`Born ${formatBirthDate(patient.birthDate.slice(0, 10))} · ${patient.phoneNumber}`}
                  aria-label={`Choose ${patient.fullName}`}
                  onClick={() =>
                    navigate(
                      newAppointmentPath(
                        {
                          _id: patient._id,
                          fullName: patient.fullName,
                          medicalHistoryId: patient.medicalHistoryId,
                        },
                        startsAt,
                      ),
                    )
                  }
                />
              ))}
            </PickList>
          ) : (
            <>
              <EmptyState
                compact
                live
                icon="search"
                action={
                  <ButtonLink
                    as={Link}
                    to={addPatientPath(startsAt)}
                    variant="secondary"
                    size={phone ? "lg" : "sm"}
                  >
                    Add patient
                  </ButtonLink>
                }
              >
                No patient found.
              </EmptyState>
              <p className="text-small text-text-muted">
                The start time is kept: after you save the patient, the
                appointment form opens for {start}.
              </p>
            </>
          ))
        )}
      </div>
    </Dialog>
  );
};

export default NewAppointmentDialog;

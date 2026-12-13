import { useId, useState } from "react";

import {
  PatientSnapshot,
  PracticeOnlineAppointment,
} from "@nizar-repo/medical-histories-types";
import { PatientMatch, PatientRouteTypes } from "@nizar-repo/patients-types";
import useToastContext from "@nizar-repo/toast/Context/useToastContext";
import {
  Button,
  Dialog,
  Field,
  FormInline,
  Notice,
  PickList,
  PickListAction,
  PickListRow,
  SearchInput,
  useConfirm,
  useIsPhone,
} from "@nizar-repo/ui";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import Api from "sdks";

import { formatBirthDate } from "./bookingFormat";
import {
  createPatientAndLink,
  failureMessage,
  formatRecordBirthDate,
  linkConfirmation,
  MATCH_FIELD_LABELS,
  RECORD_WITHOUT_HISTORY,
  UNVERIFIED_DETAILS_NOTE,
} from "./linking";

type Candidate = {
  _id: string;
  fullName: string;
  birthDate: string;
  phoneNumber: string;
  email?: string;
  medicalHistoryId?: string;
  matchedFields?: PatientMatch["matchedFields"];
};

const CandidateRow = ({
  candidate,
  busy,
  linkingId,
  onLink,
}: {
  candidate: Candidate;
  busy: boolean;
  linkingId?: string;
  onLink: (candidate: Candidate) => void;
}) => (
  <PickListRow
    name={candidate.fullName}
    meta={`Born ${formatRecordBirthDate(candidate.birthDate)} · ${candidate.phoneNumber}${candidate.email ? ` · ${candidate.email}` : ""}`}
    match={
      candidate.matchedFields && candidate.matchedFields.length > 0
        ? `Matches: ${candidate.matchedFields.map((field) => MATCH_FIELD_LABELS[field]).join(", ")}`
        : undefined
    }
    note={candidate.medicalHistoryId ? undefined : RECORD_WITHOUT_HISTORY}
    action={
      <PickListAction
        disabled={(busy && linkingId !== candidate._id) || !candidate.medicalHistoryId}
        loading={linkingId === candidate._id}
        loadingLabel="Linking..."
        aria-label={`Link to ${candidate.fullName}`}
        title={candidate.medicalHistoryId ? undefined : RECORD_WITHOUT_HISTORY}
        onClick={() => onLink(candidate)}
      >
        Link to this patient
      </PickListAction>
    }
  />
);

/**
 * "Link to a patient" for one online booking: the practice's possible
 * matches for the booking's details (matched fields marked), a plain search
 * of the practice's patients, and two outcomes, each after a confirmation
 * that names both sides: link to an existing patient, or create a new patient
 * from the booking and link to it. Nothing is linked without the doctor's
 * click and confirmation.
 */
const LinkPatientPanel = ({
  booking,
  canCreatePatient,
  onClose,
}: {
  booking: PracticeOnlineAppointment & { patientSnapshot: PatientSnapshot };
  canCreatePatient: boolean;
  onClose: () => void;
}) => {
  const snapshot = booking.patientSnapshot;
  const phone = useIsPhone();
  const queryClient = useQueryClient();
  const { toast } = useToastContext();
  const confirm = useConfirm();
  const searchId = useId();
  const [keyword, setKeyword] = useState("");
  const [searched, setSearched] = useState("");
  const [error, setError] = useState<string | null>(null);

  const matches = useQuery({
    queryKey: ["patient-matches", booking._id],
    queryFn: () =>
      Api.patientsSDK.getPatientMatches({
        query: {
          fullName: snapshot.fullName,
          birthDate: snapshot.birthDate,
          phoneNumber: snapshot.phoneNumber,
          email: snapshot.email,
        },
      }),
    refetchOnWindowFocus: false,
  });

  const search = useQuery({
    queryKey: ["patient-search", searched],
    queryFn: () =>
      Api.patientsSDK.getPatientData({
        query: { keyword: searched, limit: 10 },
      }),
    enabled: searched.length > 0,
    refetchOnWindowFocus: false,
  });

  const done = (name: string) => {
    queryClient.invalidateQueries({ queryKey: ["online-bookings"] });
    queryClient.invalidateQueries({ queryKey: ["online-booking-records"] });
    toast({ type: "success", message: `Linked to ${name}` });
    onClose();
  };

  const link = useMutation({
    mutationFn: (candidate: Candidate) =>
      Api.medicalHistoriesSDK.linkBooking({
        params: { id: booking._id },
        body: { medicalHistoryId: candidate.medicalHistoryId! },
      }),
    onSuccess: (_result, candidate) => done(candidate.fullName),
    onError: (failure) => setError(failureMessage(failure)),
  });

  const create = useMutation({
    mutationFn: () =>
      createPatientAndLink(snapshot, {
        addPatient: (patient) =>
          Api.patientsSDK.addPatientData({
            body: {
              ...patient,
              birthDate: new Date(patient.birthDate),
            } as PatientRouteTypes["/patients/"]["POST"]["body"],
          }),
        findMatches: (details) =>
          Api.patientsSDK.getPatientMatches({
            query: {
              fullName: details.fullName,
              birthDate: details.birthDate,
              phoneNumber: details.phoneNumber,
              email: details.email,
            },
          }),
        link: (medicalHistoryId) =>
          Api.medicalHistoriesSDK.linkBooking({
            params: { id: booking._id },
            body: { medicalHistoryId },
          }),
      }),
    onSuccess: (created) => {
      queryClient.invalidateQueries({ queryKey: ["patients"] });
      done(created.fullName);
    },
    onError: (failure) => {
      // The patient may exist now; the matches show it next time.
      queryClient.invalidateQueries({
        queryKey: ["patient-matches", booking._id],
      });
      setError(failureMessage(failure));
    },
  });

  const busy = link.isPending || create.isPending;
  const linkingId = link.isPending ? link.variables?._id : undefined;

  const confirmLink = async (candidate: Candidate) => {
    setError(null);
    if (
      await confirm({
        title: "Link to this patient?",
        message: linkConfirmation(snapshot, candidate),
        confirmLabel: "Link",
        cancelLabel: "Cancel",
        icon: "info",
      })
    )
      link.mutate(candidate);
  };
  const confirmCreate = async () => {
    setError(null);
    if (
      await confirm({
        title: "Create a patient and link?",
        message: linkConfirmation(snapshot, snapshot),
        confirmLabel: "Create and link",
        cancelLabel: "Cancel",
        icon: "info",
      })
    )
      create.mutate();
  };

  const searchResults: Candidate[] = (search.data?.items ?? []).map(
    (patient) => ({
      _id: patient._id,
      fullName: patient.fullName,
      birthDate: patient.birthDate,
      phoneNumber: patient.phoneNumber,
      email: patient.email,
      medicalHistoryId: patient.medicalHistoryId,
    }),
  );

  const searchControl = (
    <SearchInput
      id={`${searchId}-search`}
      labelledByField
      variant={phone ? "lg" : "default"}
      value={keyword}
      maxLength={100}
      onValueChange={setKeyword}
    />
  );

  return (
    <Dialog
      title={`Link ${snapshot.fullName} to a patient`}
      onClose={onClose}
      busy={busy}
      footer={
        <Button
          type="button"
          variant="secondary"
          size={phone ? "lg" : "md"}
          full={phone}
          onClick={onClose}
        >
          Close
        </Button>
      }
    >
      <div className="flex flex-col gap-4">
        <div className="flex flex-col gap-1">
          <p>
            Account: <strong className="wrap-anywhere">{snapshot.email}</strong>
          </p>
          <p>
            Booked as <strong>{snapshot.fullName}</strong>, born{" "}
            {formatBirthDate(snapshot.birthDate)}, {snapshot.phoneNumber}
          </p>
        </div>
        <Notice tone="warning">
          {UNVERIFIED_DETAILS_NOTE}
        </Notice>

        <section aria-label="Possible matches" className="flex flex-col gap-2">
          <h3 className="dn-form__section-title">Possible matches</h3>
          {matches.isError ? (
            <Notice
              tone="error"
              role="alert"
              title="The possible matches could not be loaded."
              actions={
                <Button
                  type="button"
                  variant="secondary"
                  size={phone ? "lg" : "sm"}
                  loading={matches.isRefetching}
                  loadingLabel="Trying again..."
                  onClick={() => void matches.refetch()}
                >
                  Try again
                </Button>
              }
            />
          ) : (
            <PickList
              label="Possible matches"
              loading={matches.isPending && "Looking for possible matches..."}
              empty="No patient of the practice has the same birth date and name, or the same phone."
            >
              {(matches.data ?? []).map((candidate) => (
                <CandidateRow
                  key={candidate._id}
                  candidate={candidate}
                  busy={busy}
                  linkingId={linkingId}
                  onLink={(candidate) => void confirmLink(candidate)}
                />
              ))}
            </PickList>
          )}
        </section>

        <section
          aria-label="Search the patients"
          className="flex flex-col gap-3"
        >
          <form
            noValidate
            onSubmit={(event) => {
              event.preventDefault();
              setSearched(keyword.trim());
            }}
          >
            <Field id={`${searchId}-search`} label="Search the patients">
              <FormInline>
                {searchControl}
                <Button
                  type="submit"
                  variant="secondary"
                  size={phone ? "lg" : "md"}
                >
                  Search
                </Button>
              </FormInline>
            </Field>
          </form>
          {searched && (search.isFetching || search.data) && (
            <PickList
              label="Search results"
              loading={search.isFetching && "Searching..."}
              empty="No patient found."
            >
              {searchResults.map((candidate) => (
                <CandidateRow
                  key={candidate._id}
                  candidate={candidate}
                  busy={busy}
                  linkingId={linkingId}
                  onLink={(candidate) => void confirmLink(candidate)}
                />
              ))}
            </PickList>
          )}
          {search.isError && (
            <Notice tone="error" role="alert">
              The patients could not be searched.
            </Notice>
          )}
        </section>

        {canCreatePatient && (
          <div className="flex flex-col items-start gap-2">
            <Button
              type="button"
              variant="secondary"
              size={phone ? "lg" : "sm"}
              full={phone}
              disabled={busy && !create.isPending}
              loading={create.isPending}
              loadingLabel="Linking..."
              onClick={() => void confirmCreate()}
            >
              Create a new patient from this booking
            </Button>
            <p className="dn-field__help">
              Uses the name, birth date, phone and email of the booking.
            </p>
          </div>
        )}

        {error && (
          <Notice role="alert" tone="error">
            {error}
          </Notice>
        )}
      </div>
    </Dialog>
  );
};

export default LinkPatientPanel;

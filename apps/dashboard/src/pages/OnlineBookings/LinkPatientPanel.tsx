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
  EmptyState,
  Field,
  Notice,
  TextField,
  useConfirm,
} from "@nizar-repo/ui";
import Icons from "@nizar-repo/ui/src/components/Icons";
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
  birthDate: string | Date;
  phoneNumber: string;
  email?: string;
  medicalHistoryId?: string;
  matchedFields?: PatientMatch["matchedFields"];
};

const CandidateRow = ({
  candidate,
  busy,
  onLink,
}: {
  candidate: Candidate;
  busy: boolean;
  onLink: (candidate: Candidate) => void;
}) => (
  <li className="flex flex-wrap items-center justify-between gap-3 rounded-lg border border-neutral-200 dark:border-neutral-700 p-3">
    <div>
      <div className="font-semibold">{candidate.fullName}</div>
      <div className="text-sm">
        Born {formatRecordBirthDate(candidate.birthDate)} ·{" "}
        {candidate.phoneNumber}
        {candidate.email ? ` · ${candidate.email}` : ""}
      </div>
      {candidate.matchedFields && candidate.matchedFields.length > 0 && (
        <div className="text-sm text-success-700 dark:text-success-300">
          Matches:{" "}
          {candidate.matchedFields
            .map((field) => MATCH_FIELD_LABELS[field])
            .join(", ")}
        </div>
      )}
    </div>
    <Button
      variant="primary"
      size="sm"
      disabled={busy || !candidate.medicalHistoryId}
      aria-label={`Link to ${candidate.fullName}`}
      title={candidate.medicalHistoryId ? undefined : RECORD_WITHOUT_HISTORY}
      onClick={() => onLink(candidate)}
    >
      Link to this patient
    </Button>
  </li>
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
    toast({ type: "success", message: `Linked to ${name}`, timer: 2000 });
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

  const confirmLink = async (candidate: Candidate) => {
    setError(null);
    if (
      await confirm({
        title: "Link to this patient?",
        message: linkConfirmation(snapshot, candidate),
        confirmLabel: "Link",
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
      })
    )
      create.mutate();
  };

  const searchResults: Candidate[] = (search.data?.items ?? []).map(
    (patient) => ({
      _id: patient._id.toString(),
      fullName: patient.fullName,
      birthDate: patient.birthDate as unknown as string,
      phoneNumber: patient.phoneNumber,
      email: patient.email,
      medicalHistoryId: patient.medicalHistoryId,
    }),
  );

  return (
    <Dialog
      title={`Link ${snapshot.fullName} to a patient`}
      onClose={onClose}
      width="lg"
    >
      <div className="space-y-1">
        <p>
          Account: <strong className="wrap-anywhere">{snapshot.email}</strong>
        </p>
        <p>
          Booked as <strong>{snapshot.fullName}</strong>, born{" "}
          {formatBirthDate(snapshot.birthDate)}, {snapshot.phoneNumber}
        </p>
        <p className="text-sm font-medium text-warning-800 dark:text-warning-200">
          {UNVERIFIED_DETAILS_NOTE}
        </p>
      </div>

      <section aria-label="Possible matches" className="space-y-2">
        <h3 className="subsection-title">Possible matches</h3>
        {matches.isPending && <p>Looking for possible matches...</p>}
        {matches.isError && (
          <p role="alert">The possible matches could not be loaded.</p>
        )}
        {matches.data && matches.data.length === 0 && (
          <EmptyState compact icon={<Icons.Users size="lg" />}>
            No patient of the practice has the same birth date and name, or the
            same phone.
          </EmptyState>
        )}
        {matches.data && matches.data.length > 0 && (
          <ul className="space-y-2">
            {matches.data.map((candidate) => (
              <CandidateRow
                key={candidate._id}
                candidate={candidate}
                busy={busy}
                onLink={(candidate) => void confirmLink(candidate)}
              />
            ))}
          </ul>
        )}
      </section>

      <section aria-label="Search the patients" className="space-y-2">
        <form
          noValidate
          className="flex flex-wrap items-end gap-2"
          onSubmit={(event) => {
            event.preventDefault();
            setSearched(keyword.trim());
          }}
        >
          <Field
            id={`${searchId}-search`}
            label="Search the patients"
            className="grow"
          >
            <TextField
              id={`${searchId}-search`}
              type="search"
              value={keyword}
              maxLength={100}
              onChange={(event) => setKeyword(event.target.value)}
            />
          </Field>
          <Button type="submit" variant="outline" size="sm">
            Search
          </Button>
        </form>
        {search.isFetching && <p>Searching...</p>}
        {searched && search.data && searchResults.length === 0 && (
          <EmptyState compact icon={<Icons.Search size="lg" />}>
            No patient found.
          </EmptyState>
        )}
        {searchResults.length > 0 && (
          <ul aria-label="Search results" className="space-y-2">
            {searchResults.map((candidate) => (
              <CandidateRow
                key={candidate._id}
                candidate={candidate}
                busy={busy}
                onLink={(candidate) => void confirmLink(candidate)}
              />
            ))}
          </ul>
        )}
      </section>

      {canCreatePatient && (
        <div className="space-y-1">
          <Button
            variant="primary"
            size="sm"
            disabled={busy}
            onClick={() => void confirmCreate()}
          >
            Create a new patient from this booking
          </Button>
          <p className="text-sm text-gray-600 dark:text-gray-400">
            Uses the name, birth date, phone and email of the booking.
          </p>
        </div>
      )}

      {busy && <p>Linking...</p>}
      {error && (
        <Notice role="alert" tone="error">
          {error}
        </Notice>
      )}
    </Dialog>
  );
};

export default LinkPatientPanel;

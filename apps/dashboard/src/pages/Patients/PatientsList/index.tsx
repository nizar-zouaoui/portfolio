import { Link } from "react-router";

import { PatientJson } from "@nizar-repo/patients-types";
import {
  PaginationQuery,
  SortDirection,
} from "@nizar-repo/shared-types/PaginationTypes";
import {
  AvatarRow,
  Badge,
  Button,
  ButtonLink,
  ControlledDataTable,
  countLabel,
  type DataTableColumn,
  formatBirthDate,
  Notice,
  PageHeader,
  PageMessage,
  PatientCard,
  PatientCardAction,
  PatientListBar,
  PatientSort,
  TableActions,
  TableLine,
  TableName,
  TablePrimary,
  TableSecondary,
  TableStack,
  useIsPhone,
} from "@nizar-repo/ui";
import useAccess from "contexts/AuthContext/useAccess";

import SEOHelmet from "components/SEO";
import ShowArchivedSwitch from "components/ShowArchivedSwitch";

import { WRITE_PATIENTS } from "helpers/clinicAccess";

import usePatientsList from "./usePatientsList";
import { ageLine, appointmentsPath, bornLine, formatPhone } from "../patientFormat";

/** The note above the archived patients. */
export const ARCHIVED_PATIENTS_NOTE =
  "Archived patients keep their medical history, appointments and online account link; open one to see or manage them.";

/** The phone sort button's words for the list's order, and the order it moves to. */
const SORTS: { label: string; field: string; direction: SortDirection }[] = [
  { label: "Newest first", field: "createdAt", direction: SortDirection.desc },
  { label: "Name, A to Z", field: "fullName", direction: SortDirection.asc },
  { label: "Name, Z to A", field: "fullName", direction: SortDirection.desc },
];

const sortIndex = (query: PaginationQuery) => {
  const index = SORTS.findIndex(
    (sort) =>
      sort.field === query["sort-field"] &&
      sort.direction === (query["sort-direction"] ?? SortDirection.desc),
  );
  return index === -1 ? 0 : index;
};

/** The phone sort button: shows the order, and moves to the next one. */
const PhoneSort = ({
  query,
  setQuery,
}: {
  query: PaginationQuery;
  setQuery: React.Dispatch<React.SetStateAction<PaginationQuery>>;
}) => {
  const current = SORTS[sortIndex(query)];
  const next = SORTS[(sortIndex(query) + 1) % SORTS.length];
  return (
    <PatientSort
      aria-label={`Sorted: ${current.label}. Sort by ${next.label}`}
      onClick={() =>
        setQuery((prev) => ({
          ...prev,
          page: 1,
          "sort-field": next.field,
          "sort-direction": next.direction,
        }))
      }
    >
      {current.label}
    </PatientSort>
  );
};

/**
 * The patients list (boards f08-01 to f08-10): the page header with "Add
 * patient", the table card (search, "Show archived", sortable columns,
 * quiet row actions, count and pager), the phone card list, and the
 * loading, empty, no-match and could-not-load states.
 */
const PatientsList = () => {
  const {
    data,
    isLoading,
    query,
    setQuery,
    showArchived,
    setShowArchived,
    archivePatient,
    restorePatient,
    isBusy,
    pendingId,
    loadFailed,
    retry,
  } = usePatientsList();
  const { can } = useAccess();
  const canWrite = can(WRITE_PATIENTS);
  const phone = useIsPhone();
  const size = phone ? "lg" : "md";

  const addPatient = (
    <ButtonLink as={Link} to="/patients/add" icon="plus" size={size} full={phone}>
      Add patient
    </ButtonLink>
  );

  const count = loadFailed
    ? undefined
    : isLoading
      ? "Loading patients"
      : countLabel(data?.totalCount ?? 0, showArchived ? "archived patient" : "patient");

  const columns: DataTableColumn<PatientJson>[] = [
    {
      title: "Patient name",
      selector: "fullName",
      sortable: true,
      rowHeader: true,
      width: "name",
      cell: (row) => (
        <AvatarRow as="span" name={row.fullName}>
          <TableName as={Link} to={appointmentsPath(row._id)}>
            {row.fullName}
          </TableName>
          {row.archived && <Badge tone="neutral">Archived</Badge>}
        </AvatarRow>
      ),
    },
    {
      title: "Contact information",
      selector: "phoneNumber",
      sortable: true,
      width: "contact",
      cell: (row) => (
        <TableStack>
          <TableLine icon="phone">{formatPhone(row.phoneNumber)}</TableLine>
          <TableLine icon="mail" sub>
            <span>{row.email || "No email"}</span>
          </TableLine>
        </TableStack>
      ),
    },
    {
      title: "Birth date",
      selector: "birthDate",
      sortable: true,
      width: "date",
      cell: (row) => (
        <>
          <TablePrimary>{formatBirthDate(row.birthDate)}</TablePrimary>
          <TableSecondary>{ageLine(row.birthDate)}</TableSecondary>
        </>
      ),
    },
    {
      title: "Actions",
      actions: "wide",
      nowrap: true,
      cell: (row) => (
        <TableActions>
          <ButtonLink as={Link} to={appointmentsPath(row._id)} variant="quiet" size="sm">
            Appointments
          </ButtonLink>
          {canWrite &&
            (row.archived ? (
              <Button
                type="button"
                variant="quiet"
                size="sm"
                disabled={isBusy && pendingId !== row._id}
                loading={pendingId === row._id}
                onClick={() => restorePatient(row._id)}
              >
                Restore
              </Button>
            ) : (
              <>
                <ButtonLink as={Link} to={`/patients/edit/${row._id}`} variant="quiet" size="sm">
                  Edit
                </ButtonLink>
                <Button
                  type="button"
                  variant="destructive-quiet"
                  size="sm"
                  disabled={isBusy && pendingId !== row._id}
                  loading={pendingId === row._id}
                  onClick={() => archivePatient(row._id, row.fullName)}
                >
                  Archive
                </Button>
              </>
            ))}
        </TableActions>
      ),
    },
  ];

  /** The phone form of a row (board f08-01-p). */
  const renderCard = (row: PatientJson) => (
    <PatientCard
      name={row.fullName}
      renderName={(props) => <Link to={appointmentsPath(row._id)} {...props} />}
      phone={formatPhone(row.phoneNumber)}
      email={row.email || undefined}
      born={bornLine(row.birthDate)}
      archived={row.archived}
      badge={row.archived ? <Badge tone="neutral">Archived</Badge> : undefined}
      // A flat list, so the card lays out two or three actions.
      actions={[
        <ButtonLink
          key="appointments"
          as={Link}
          to={appointmentsPath(row._id)}
          variant="quiet"
          size="lg"
          icon="calendar"
          className="dn-patient-card__action"
        >
          Appointments
        </ButtonLink>,
        ...(!canWrite
          ? []
          : row.archived
            ? [
                <PatientCardAction
                  key="restore"
                  icon="restore"
                  disabled={isBusy && pendingId !== row._id}
                  loading={pendingId === row._id}
                  onClick={() => restorePatient(row._id)}
                >
                  Restore
                </PatientCardAction>,
              ]
            : [
                <ButtonLink
                  key="edit"
                  as={Link}
                  to={`/patients/edit/${row._id}`}
                  variant="quiet"
                  size="lg"
                  icon="edit"
                  className="dn-patient-card__action"
                >
                  Edit
                </ButtonLink>,
                <PatientCardAction
                  key="archive"
                  variant="destructive-quiet"
                  icon="archive"
                  disabled={isBusy && pendingId !== row._id}
                  loading={pendingId === row._id}
                  onClick={() => archivePatient(row._id, row.fullName)}
                >
                  Archive
                </PatientCardAction>,
              ]),
      ]}
    />
  );

  return (
    <>
      <SEOHelmet
        description="Comprehensive patient management system for medical practices. View, edit, and manage patient records efficiently."
        title="Patients"
      />

      <PageHeader
        icon="users"
        title="Patients"
        count={count}
        actions={canWrite && !loadFailed ? addPatient : undefined}
      />

      {loadFailed ? (
        <div className="flex justify-center pt-2 desktop:pt-8">
          <PageMessage
            className="w-full max-w-content-reading"
            tone="error"
            icon="alert"
            headingLevel={2}
            title="The patients could not be loaded"
            text="The list did not arrive. Check your connection, then try again."
            actions={
              <Button type="button" icon="restore" size={size} full={phone} onClick={retry}>
                Try again
              </Button>
            }
            plain
            role="alert"
          />
        </div>
      ) : (
        <>
          {showArchived && <Notice tone="info">{ARCHIVED_PATIENTS_NOTE}</Notice>}

          <ControlledDataTable<PatientJson>
            title={showArchived ? "Archived patients" : "Patients"}
            searchLabel="Search patients"
            showSearch
            toolbar={<ShowArchivedSwitch checked={showArchived} onChange={setShowArchived} />}
            phoneBar={
              <PatientListBar>
                <ShowArchivedSwitch size="md" checked={showArchived} onChange={setShowArchived} />
                <PhoneSort query={query} setQuery={setQuery} />
              </PatientListBar>
            }
            className={phone ? "flex flex-col gap-3" : undefined}
            columns={columns}
            keyExtractor={(item) => item._id}
            rowArchived={(item) => Boolean(item.archived)}
            renderCard={renderCard}
            cardListLabel={showArchived ? "Archived patients" : "Patients"}
            itemNoun={showArchived ? ["archived patient", "archived patients"] : ["patient", "patients"]}
            emptyIcon={showArchived ? "archive" : "users"}
            emptyStateMessage={showArchived ? "No archived patients." : "No patients yet."}
            emptyAction={showArchived || !canWrite ? undefined : addPatient}
            data={data}
            isLoading={isLoading}
            query={query}
            setQuery={setQuery}
          />
        </>
      )}
    </>
  );
};

export default PatientsList;

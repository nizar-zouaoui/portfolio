import { Link } from "react-router";

import {
  DOCTOR_APPLICATION_STATUS,
  DoctorApplicationJson,
} from "@nizar-repo/practices-types";
import {
  ButtonLink,
  Card,
  CardBody,
  CardFooter,
  CardHeader,
  CardRow,
  ControlledDataTable,
  countLabel,
  formatDate,
  PageHeader,
  SelectField,
  TableActions,
  TablePrimary,
} from "@nizar-repo/ui";

import SEOHelmet from "components/SEO";

import useApplicationsList, { StatusFilter } from "./useApplicationsList";
import { ApplicationStatusBadge } from "../ApplicationStatusBadge";
import {
  LoadFailedMessage,
} from "../../Practices/setupParts";
import usePhoneSize from "../../Practices/usePhoneSize";

type Application = DoctorApplicationJson;

const STATUS_OPTIONS: { value: StatusFilter; label: string }[] = [
  { value: DOCTOR_APPLICATION_STATUS.PENDING, label: "Pending" },
  { value: DOCTOR_APPLICATION_STATUS.APPROVED, label: "Approved" },
  { value: DOCTOR_APPLICATION_STATUS.REJECTED, label: "Rejected" },
  { value: "ALL", label: "All" },
];

const APPLICATION_NOUN = ["application", "applications"] as const;

const submittedOn = (date?: string) => (date ? formatDate(date) : "-");

/** Every doctor application, for an administrator; pending ones first by default (flow f14-01). */
const ApplicationsList = () => {
  const { phone } = usePhoneSize();
  const {
    data,
    isLoading,
    loadFailed,
    retry,
    query,
    setQuery,
    status,
    setStatus,
  } = useApplicationsList();

  const seo = (
    <SEOHelmet description="Doctor applications" title="Applications" />
  );
  const header = (
    <PageHeader
      icon="id-card"
      title="Applications"
      count={
        loadFailed || isLoading
          ? undefined
          : countLabel(data?.totalCount ?? 0, "application")
      }
    />
  );

  if (loadFailed && !isLoading)
    return (
      <>
        {seo}
        {header}
        <LoadFailedMessage
          title="The applications could not be loaded"
          text="The list did not load, so it may not be empty. Try again."
          onRetry={retry}
        />
      </>
    );

  const statusFilter = (
    <SelectField
      aria-label="Status"
      size={phone ? "lg" : "md"}
      className={phone ? "w-full" : "max-w-[calc(var(--space-96)*2)]"}
      value={status}
      onChange={(event) => setStatus(event.target.value as StatusFilter)}
    >
      {STATUS_OPTIONS.map(({ value, label }) => (
        <option key={value} value={value}>
          {label}
        </option>
      ))}
    </SelectField>
  );

  return (
    <>
      {seo}
      {header}
      <ControlledDataTable<Application>
        title="Applications"
        columns={[
          {
            title: "Applicant",
            rowHeader: true,
            cell: (row) => <TablePrimary>{row.applicantEmail}</TablePrimary>,
            selector: "applicantEmail",
            sortable: true,
          },
          {
            title: "Practice",
            cell: (row) => (
              <TablePrimary bold>{row.practiceName}</TablePrimary>
            ),
            selector: "practiceName",
            sortable: true,
          },
          {
            title: "City",
            cell: (row) => row.address?.city || "-",
          },
          {
            title: "Status",
            cell: (row) => (
              <ApplicationStatusBadge
                status={row.status}
                roleGranted={row.roleGranted}
              />
            ),
            selector: "status",
            sortable: true,
            nowrap: true,
          },
          {
            title: "Submitted",
            cell: (row) => submittedOn(row.createdAt),
            selector: "createdAt",
            sortable: true,
            nowrap: true,
          },
          {
            title: "Actions",
            actions: true,
            cell: (row) => (
              <TableActions>
                <ButtonLink
                  as={Link}
                  to={row._id}
                  variant="quiet"
                  size="sm"
                  aria-label={`Open the application of ${row.practiceName}`}
                >
                  Open
                </ButtonLink>
              </TableActions>
            ),
          },
        ]}
        keyExtractor={(item) => item._id}
        // The phone's search, filter, cards and count, 16px apart (board f15-01-p).
        className={phone ? "flex flex-col gap-4" : undefined}
        showSearch
        searchLabel="Search applications"
        toolbar={phone ? undefined : statusFilter}
        phoneBar={statusFilter}
        data={data}
        isLoading={isLoading}
        query={query}
        setQuery={setQuery}
        emptyIcon="id-card"
        emptyStateMessage="No applications."
        itemNoun={APPLICATION_NOUN}
        cardListLabel="Applications"
        renderCard={(row) => (
          <li>
            <Card as="article" padding="none" round>
              <CardHeader
                title={row.practiceName}
                badge={
                  <ApplicationStatusBadge
                    status={row.status}
                    roleGranted={row.roleGranted}
                  />
                }
              />
              <CardBody>
                <CardRow term="Applicant">{row.applicantEmail}</CardRow>
                <CardRow term="City">{row.address?.city || "-"}</CardRow>
                <CardRow term="Submitted">
                  {submittedOn(row.createdAt)}
                </CardRow>
              </CardBody>
              <CardFooter>
                <ButtonLink
                  as={Link}
                  to={row._id}
                  variant="secondary"
                  size="lg"
                  full
                  aria-label={`Open the application of ${row.practiceName}`}
                >
                  Open
                </ButtonLink>
              </CardFooter>
            </Card>
          </li>
        )}
      />
    </>
  );
};

export default ApplicationsList;

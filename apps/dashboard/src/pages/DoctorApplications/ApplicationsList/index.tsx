import { FaUserMd } from "react-icons/fa";
import { Link } from "react-router";

import {
  DOCTOR_APPLICATION_STATUS,
  DoctorApplicationRouteTypes,
} from "@nizar-repo/practices-types";
import {
  Button,
  ControlledDataTable,
  countLabel,
  Field,
  PageHeader,
  SelectField,
} from "@nizar-repo/ui";

import SEOHelmet from "components/SEO";

import useApplicationsList, { StatusFilter } from "./useApplicationsList";
import { ApplicationStatusBadge } from "../ApplicationStatusBadge";

type Application =
  DoctorApplicationRouteTypes["/applications/"]["GET"]["response"]["items"][number];

const STATUS_OPTIONS: { value: StatusFilter; label: string }[] = [
  { value: DOCTOR_APPLICATION_STATUS.PENDING, label: "Pending" },
  { value: DOCTOR_APPLICATION_STATUS.APPROVED, label: "Approved" },
  { value: DOCTOR_APPLICATION_STATUS.REJECTED, label: "Rejected" },
  { value: "ALL", label: "All" },
];

const submittedOn = (date?: string | Date) =>
  date ? new Date(date).toLocaleDateString() : "-";

/** Every doctor application, for an administrator; pending ones first by default. */
const ApplicationsList = () => {
  const { data, isLoading, query, setQuery, status, setStatus } =
    useApplicationsList();

  return (
    <div className="content-wide">
      <SEOHelmet
        description="Doctor applications"
        title="Doctor applications - Dashboard"
      />
      <PageHeader
        icon={<FaUserMd />}
        title="Applications"
        description={countLabel(data?.totalCount ?? 0, "application")}
      />
      <div className="mb-6 flex flex-wrap items-end gap-4">
        <Field id="applications-status" label="Status" className="w-48">
          <SelectField
            id="applications-status"
            value={status}
            onChange={(event) => setStatus(event.target.value as StatusFilter)}
          >
            {STATUS_OPTIONS.map(({ value, label }) => (
              <option key={value} value={value}>
                {label}
              </option>
            ))}
          </SelectField>
        </Field>
      </div>

        <ControlledDataTable<Application>
          columns={[
            {
              title: "Applicant",
              cell: (row) => (
                <span className="text-gray-900 dark:text-white">
                  {row.applicantEmail}
                </span>
              ),
              selector: "applicantEmail",
              sortable: true,
              className: "cell-text",
            },
            {
              title: "Practice",
              cell: (row) => (
                <span className="font-semibold text-gray-900 dark:text-white">
                  {row.practiceName}
                </span>
              ),
              selector: "practiceName",
              sortable: true,
              className: "cell-text",
            },
            {
              title: "City",
              cell: (row) => (
                <span className="text-gray-900 dark:text-white">
                  {row.address?.city || "-"}
                </span>
              ),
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
              className: "cell-nowrap",
            },
            {
              title: "Submitted",
              cell: (row) => (
                <span className="text-gray-900 dark:text-white">
                  {submittedOn(row.createdAt)}
                </span>
              ),
              selector: "createdAt",
              sortable: true,
              className: "cell-nowrap",
            },
            {
              title: "Actions",
              className: "cell-nowrap",
              cell: (row) => (
                <Link to={row._id.toString()}>
                  <Button
                    variant="secondary"
                    size="sm"
                    aria-label={`Open the application of ${row.practiceName}`}
                  >
                    Open
                  </Button>
                </Link>
              ),
            },
          ]}
          keyExtractor={(item) => item._id.toString()}
          showSearch
          data={data}
          isLoading={isLoading}
          query={query}
          setQuery={setQuery}
          emptyStateMessage="No application found"
        />
    </div>
  );
};

export default ApplicationsList;

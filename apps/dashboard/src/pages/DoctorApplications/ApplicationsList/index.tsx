import { FaUserMd } from "react-icons/fa";
import { Link } from "react-router";

import {
  DOCTOR_APPLICATION_STATUS,
  DoctorApplicationRouteTypes,
} from "@nizar-repo/practices-types";
import { Button, ControlledDataTable } from "@nizar-repo/ui";
import usePageHeaderInit from "contexts/PageHeaderContext/usePageHeaderInit";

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
  usePageHeaderInit({
    title: "Applications",
    description: "Dentists who asked for their own practice.",
    icon: <FaUserMd />,
  });
  const { data, isLoading, query, setQuery, status, setStatus } =
    useApplicationsList();

  return (
    <div className="max-w-7xl mx-auto px-6 py-8">
      <SEOHelmet
        description="Doctor applications"
        title="Doctor applications - Dashboard"
      />
      <div className="mb-8 flex flex-wrap items-end justify-between gap-4">
        <div>
          <h1 className="text-3xl font-bold text-gray-900 dark:text-white">
            Doctor applications
          </h1>
          <p className="text-gray-600 dark:text-gray-400">
            {data?.totalCount ?? 0} applications
          </p>
        </div>
        <label className="flex flex-col text-sm font-medium text-gray-700 dark:text-gray-300">
          Status
          <select
            className="mt-1 rounded-lg border border-neutral-300 bg-white px-3 py-2 text-sm dark:border-neutral-600 dark:bg-neutral-800 dark:text-white"
            value={status}
            onChange={(event) => setStatus(event.target.value as StatusFilter)}
          >
            {STATUS_OPTIONS.map(({ value, label }) => (
              <option key={value} value={value}>
                {label}
              </option>
            ))}
          </select>
        </label>
      </div>

      <div className="unified-card overflow-hidden">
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
            },
            {
              title: "Actions",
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
    </div>
  );
};

export default ApplicationsList;

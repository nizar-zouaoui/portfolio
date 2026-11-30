import { FaHospital } from "react-icons/fa";

import {
  PRACTICE_STATUS,
  PracticeRouteTypes,
} from "@nizar-repo/practices-types";
import { Button, ControlledDataTable } from "@nizar-repo/ui";
import useAccess from "contexts/AuthContext/useAccess";
import usePageHeaderInit from "contexts/PageHeaderContext/usePageHeaderInit";

import SEOHelmet from "components/SEO";

import { WRITE_ALL_PRACTICES } from "helpers/clinicAccess";

import usePracticesList from "./usePracticesList";
import { PracticeStatusBadge } from "../PracticeStatusBadge";

type Practice =
  PracticeRouteTypes["/practices/"]["GET"]["response"]["items"][number];

/** Every practice, for an administrator: name, city, status, suspend or reactivate. */
const PracticesList = () => {
  usePageHeaderInit({
    title: "All practices",
    description: "Every practice on the platform.",
    icon: <FaHospital />,
  });
  const { can } = useAccess();
  const canChangeStatus = can(WRITE_ALL_PRACTICES);
  const { data, isLoading, query, setQuery, toggleStatus, retryStatus, isStatusLoading } =
    usePracticesList();

  return (
    <div className="max-w-7xl mx-auto px-6 py-8">
      <SEOHelmet description="Every practice" title="All practices - Dashboard" />
      <div className="mb-8">
        <h1 className="text-3xl font-bold text-gray-900 dark:text-white">
          All practices
        </h1>
        <p className="text-gray-600 dark:text-gray-400">
          {data?.totalCount ?? 0} practices
        </p>
      </div>

      <div className="unified-card overflow-hidden">
        <ControlledDataTable<Practice>
          columns={[
            {
              title: "Name",
              cell: (row) => (
                <div>
                  <div className="font-semibold text-gray-900 dark:text-white">
                    {row.name}
                  </div>
                  <div className="text-sm text-gray-500 dark:text-gray-400 font-mono">
                    {row.slug}
                  </div>
                </div>
              ),
              selector: "name",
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
                <div>
                  <PracticeStatusBadge status={row.status} />
                  {row.onlineBookingSynced === false && (
                    <div className="text-xs text-error-600 dark:text-error-400 mt-1">
                      Online booking not updated
                    </div>
                  )}
                </div>
              ),
              selector: "status",
              sortable: true,
            },
            ...(canChangeStatus
              ? [
                  {
                    title: "Actions",
                    cell: (row: Practice) => {
                      const active = row.status === PRACTICE_STATUS.ACTIVE;
                      return (
                        <div className="flex gap-2">
                          <Button
                            disabled={isStatusLoading}
                            variant={active ? "error" : "secondary"}
                            size="sm"
                            aria-label={`${active ? "Suspend" : "Reactivate"} ${row.name}`}
                            onClick={() =>
                              toggleStatus(row._id.toString(), row.name, row.status)
                            }
                          >
                            {active ? "Suspend" : "Reactivate"}
                          </Button>
                          {row.onlineBookingSynced === false && (
                            <Button
                              disabled={isStatusLoading}
                              variant="outline"
                              size="sm"
                              aria-label={`Retry updating online booking of ${row.name}`}
                              onClick={() => retryStatus(row._id.toString(), row.status)}
                            >
                              Retry
                            </Button>
                          )}
                        </div>
                      );
                    },
                  },
                ]
              : []),
          ]}
          keyExtractor={(item) => item._id.toString()}
          showSearch
          data={data}
          isLoading={isLoading}
          query={query}
          setQuery={setQuery}
          emptyStateMessage="No practice found"
        />
      </div>
    </div>
  );
};

export default PracticesList;

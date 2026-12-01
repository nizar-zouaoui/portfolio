import {
  PRACTICE_STATUS,
  PracticeRouteTypes,
} from "@nizar-repo/practices-types";
import {
  Button,
  ControlledDataTable,
  countLabel,
  PageHeader,
} from "@nizar-repo/ui";
import Icons from "@nizar-repo/ui/src/components/Icons";
import useAccess from "contexts/AuthContext/useAccess";

import { SectionIcon } from "components/Layout/sectionIcons";
import SEOHelmet from "components/SEO";

import { WRITE_ALL_PRACTICES } from "helpers/clinicAccess";

import usePracticesList from "./usePracticesList";
import { PracticeStatusBadge } from "../PracticeStatusBadge";

type Practice =
  PracticeRouteTypes["/practices/"]["GET"]["response"]["items"][number];

/** Every practice, for an administrator: name, city, status, suspend or reactivate. */
const PracticesList = () => {
  const { can } = useAccess();
  const canChangeStatus = can(WRITE_ALL_PRACTICES);
  const {
    data,
    isLoading,
    query,
    setQuery,
    toggleStatus,
    retryStatus,
    isStatusLoading,
  } = usePracticesList();

  return (
    <div className="content-wide">
      <SEOHelmet
        description="Every practice"
        title="All practices - Dashboard"
      />
      <PageHeader
        icon={<SectionIcon.practices />}
        title="All practices"
        description={countLabel(data?.totalCount ?? 0, "practice")}
      />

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
            className: "cell-nowrap",
          },
          ...(canChangeStatus
            ? [
                {
                  title: "Actions",
                  className: "cell-nowrap",
                  cell: (row: Practice) => {
                    const active = row.status === PRACTICE_STATUS.ACTIVE;
                    return (
                      <div className="flex gap-2">
                        <Button
                          disabled={isStatusLoading}
                          variant={active ? "error-outline" : "outline"}
                          size="sm"
                          aria-label={`${active ? "Suspend" : "Reactivate"} ${row.name}`}
                          onClick={() =>
                            toggleStatus(
                              row._id.toString(),
                              row.name,
                              row.status,
                            )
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
                            onClick={() =>
                              retryStatus(row._id.toString(), row.status)
                            }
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
        emptyIcon={<Icons.Folder size="lg" />}
        emptyStateMessage="No practices."
      />
    </div>
  );
};

export default PracticesList;

import { useState } from "react";
import { Link } from "react-router";

import { ACT_DURATION_LIMITS, ActRouteTypes } from "@nizar-repo/medical-histories-types";
import {
  Button,
  ButtonLink,
  ControlledDataTable,
  countLabel,
  PageHeader,
} from "@nizar-repo/ui";
import Icons from "@nizar-repo/ui/src/components/Icons";

import SEOHelmet from "components/SEO";
import ShowArchivedSwitch from "components/ShowArchivedSwitch";

import useActsList from "./useActList";
import { formatDuration } from "../Forms/ActForm/actFields";

const DESCRIPTION_PREVIEW_LENGTH = 100;

/** A description cut to a preview, with a button that shows all of it. */
const Description = ({ text }: { text: string }) => {
  const [expanded, setExpanded] = useState(false);
  const isLong = text.length > DESCRIPTION_PREVIEW_LENGTH;

  return (
    <div className="max-w-md">
      <p className="text-gray-900 dark:text-white">
        {!isLong || expanded
          ? text
          : `${text.slice(0, DESCRIPTION_PREVIEW_LENGTH)}...`}
      </p>
      {isLong && (
        <button
          type="button"
          aria-expanded={expanded}
          onClick={() => setExpanded((value) => !value)}
          className="text-primary-600 text-sm hover:text-primary-700 mt-1"
        >
          {expanded ? "Show less" : "Read more"}
        </button>
      )}
    </div>
  );
};

const ActsList = () => {

  const {
    data,
    isLoading,
    query,
    setQuery,
    showArchived,
    setShowArchived,
    archiveAct,
    restoreAct,
    isBusy,
  } = useActsList();

  return (
    <div className="content-wide">
      <SEOHelmet
        description="Medical acts and procedures management for patient care billing."
        title="Medical Acts - Dashboard"
      />

      <PageHeader
        icon={<Icons.Heart />}
        title="Acts"
        description={
          showArchived
            ? countLabel(data?.totalCount ?? 0, "archived act")
            : countLabel(data?.totalCount ?? 0, "act")
        }
        actions={
          <ButtonLink
            as={Link}
            to="/acts/add"
            leftIcon={<Icons.Plus className="w-4 h-4" />}
          >
            Add New Act
          </ButtonLink>
        }
      />
      <div className="mb-6 flex flex-wrap items-center gap-4">
        <ShowArchivedSwitch checked={showArchived} onChange={setShowArchived} />
        {showArchived && (
          <p className="text-sm text-neutral-600 dark:text-neutral-300">
            Archived acts are hidden from new appointments and from online
            booking; the appointments that have them keep them.
          </p>
        )}
      </div>

      {/* Data Table Container */}
      <div className="unified-card overflow-hidden">
        <ControlledDataTable<
          ActRouteTypes["/acts/"]["GET"]["response"]["items"][number]
        >
          columns={[
            {
              title: "Act Information",
              cell: (row) => (
                <div className="flex items-center gap-3">
                  <div className="w-10 h-10 bg-secondary-100 dark:bg-secondary-900 rounded-full flex items-center justify-center">
                    <Icons.Heart className="w-5 h-5 text-secondary-600" />
                  </div>
                  <div>
                    <div className="font-semibold text-gray-900 dark:text-white">
                      {row.name}
                    </div>
                    <div className="text-sm text-gray-500 dark:text-gray-400">
                      Act ID: {row._id.toString().slice(-8)}
                    </div>
                  </div>
                </div>
              ),
              selector: "name",
              sortable: true,
            },
            {
              title: "Description",
              cell: (row) => <Description text={row.description} />,
              selector: "description",
              sortable: true,
            },
            {
              title: "Price",
              cell: (row) => (
                <div className="flex items-center gap-2">
                  <Icons.Check className="w-4 h-4 text-success-600" />
                  <span className="font-semibold text-gray-900 dark:text-white">
                    ${row.price.toFixed(2)}
                  </span>
                </div>
              ),
              selector: "price",
              sortable: true,
            },
            {
              title: "Duration",
              cell: (row) => (
                <span className="text-gray-900 dark:text-white">
                  {formatDuration(row.durationMinutes ?? ACT_DURATION_LIMITS.DEFAULT)}
                </span>
              ),
            },
            {
              title: "Actions",
              cell: (row) =>
                row.archived ? (
                  <div className="flex items-center gap-2">
                    <span className="text-xs font-medium px-2 py-1 rounded-sm bg-gray-100 dark:bg-gray-800 text-gray-700 dark:text-gray-300">
                      Archived
                    </span>
                    <Button
                      disabled={isBusy}
                      variant="secondary"
                      size="sm"
                      onClick={() => restoreAct(row._id.toString())}
                      className="flex items-center gap-1"
                    >
                      {isBusy ? (
                        <Icons.LoadingSpinner className="w-3 h-3" />
                      ) : (
                        <Icons.Check className="w-3 h-3" />
                      )}
                      Restore
                    </Button>
                  </div>
                ) : (
                  <div className="flex items-center gap-2">
                    <Link to={`/acts/edit/${row._id}`}>
                      <Button
                        disabled={isBusy}
                        variant="secondary"
                        size="sm"
                        className="flex items-center gap-1"
                      >
                        <Icons.Edit className="w-3 h-3" />
                        Edit
                      </Button>
                    </Link>
                    <Button
                      disabled={isBusy}
                      variant="error"
                      size="sm"
                      onClick={() => archiveAct(row._id.toString(), row.name)}
                      className="flex items-center gap-1"
                    >
                      {isBusy ? (
                        <Icons.LoadingSpinner className="w-3 h-3" />
                      ) : (
                        <Icons.Delete className="w-3 h-3" />
                      )}
                      Archive
                    </Button>
                  </div>
                ),
            },
          ]}
          keyExtractor={(item) => item._id.toString()}
          showSearch
          data={data}
          isLoading={isLoading}
          query={query}
          setQuery={setQuery}
        />
      </div>

      {/* Quick Stats */}
      <div className="mt-8 grid grid-cols-1 md:grid-cols-3 gap-6">
        <div className="unified-card p-6 text-center">
          <div className="w-12 h-12 bg-secondary-100 dark:bg-secondary-900 rounded-xl flex items-center justify-center mx-auto mb-4">
            <Icons.Heart className="w-6 h-6 text-secondary-600" />
          </div>
          <div className="text-2xl font-bold text-gray-900 dark:text-white mb-1">
            {data?.totalCount ?? 0}
          </div>
          <div className="text-sm text-gray-600 dark:text-gray-400">
            Total Acts
          </div>
        </div>

        <div className="unified-card p-6 text-center">
          <div className="w-12 h-12 bg-success-100 dark:bg-success-900 rounded-xl flex items-center justify-center mx-auto mb-4">
            <Icons.Check className="w-6 h-6 text-success-600" />
          </div>
          <div className="text-2xl font-bold text-gray-900 dark:text-white mb-1">
            $
            {data?.items?.reduce((sum, act) => sum + act.price, 0).toFixed(2) ||
              "0.00"}
          </div>
          <div className="text-sm text-gray-600 dark:text-gray-400">
            Total Value (on this page)
          </div>
        </div>

        <div className="unified-card p-6 text-center">
          <div className="w-12 h-12 bg-primary-100 dark:bg-primary-900 rounded-xl flex items-center justify-center mx-auto mb-4">
            <Icons.ChevronUp className="w-6 h-6 text-primary-600" />
          </div>
          <div className="text-2xl font-bold text-gray-900 dark:text-white mb-1">
            $
            {data?.items?.length
              ? (
                  data.items.reduce((sum, act) => sum + act.price, 0) /
                  data.items.length
                ).toFixed(2)
              : "0.00"}
          </div>
          <div className="text-sm text-gray-600 dark:text-gray-400">
            Average Price (on this page)
          </div>
        </div>
      </div>
    </div>
  );
};

export default ActsList;

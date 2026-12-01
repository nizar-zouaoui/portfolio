import { useState } from "react";
import { Link } from "react-router";

import {
  ACT_DURATION_LIMITS,
  ActRouteTypes,
} from "@nizar-repo/medical-histories-types";
import {
  Badge,
  Button,
  ButtonLink,
  ControlledDataTable,
  countLabel,
  formatPrice,
  PageHeader,
} from "@nizar-repo/ui";
import Icons from "@nizar-repo/ui/src/components/Icons";

import { SectionIcon } from "components/Layout/sectionIcons";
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
        icon={<SectionIcon.acts />}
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

      <ControlledDataTable<
        ActRouteTypes["/acts/"]["GET"]["response"]["items"][number]
      >
        columns={[
          {
            title: "Act Information",
            cell: (row) => (
              <div className="flex items-center gap-3">
                <div className="w-10 h-10 bg-secondary-100 dark:bg-secondary-900 rounded-full flex items-center justify-center">
                  <SectionIcon.acts className="w-5 h-5 text-secondary-600" />
                </div>
                <div className="font-semibold text-gray-900 dark:text-white">
                  {row.name}
                </div>
              </div>
            ),
            selector: "name",
            sortable: true,
            className: "cell-text",
          },
          {
            title: "Description",
            cell: (row) => <Description text={row.description} />,
            selector: "description",
            sortable: true,
            className: "min-w-64",
          },
          {
            title: "Price",
            cell: (row) => (
              <div className="flex items-center gap-2">
                <Icons.Check className="w-4 h-4 text-success-600" />
                <span className="font-semibold text-gray-900 dark:text-white">
                  {formatPrice(row.price)}
                </span>
              </div>
            ),
            selector: "price",
            sortable: true,
            className: "cell-nowrap",
          },
          {
            title: "Duration",
            className: "cell-nowrap",
            cell: (row) => (
              <span className="text-gray-900 dark:text-white">
                {formatDuration(
                  row.durationMinutes ?? ACT_DURATION_LIMITS.DEFAULT,
                )}
              </span>
            ),
          },
          {
            title: "Actions",
            className: "cell-nowrap",
            cell: (row) =>
              row.archived ? (
                <div className="flex items-center gap-2">
                  <Badge tone="grey">Archived</Badge>
                  <Button
                    disabled={isBusy}
                    variant="outline"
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
                  <ButtonLink
                    as={Link}
                    to={`/acts/edit/${row._id}`}
                    variant="outline"
                    size="sm"
                  >
                    <Icons.Edit className="w-3 h-3" />
                    Edit
                  </ButtonLink>
                  <Button
                    disabled={isBusy}
                    variant="error-outline"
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
        emptyIcon={<SectionIcon.acts size="lg" />}
        emptyStateMessage={showArchived ? "No archived acts." : "No acts yet."}
        emptyAction={
          showArchived ? undefined : (
            <ButtonLink
              as={Link}
              to="/acts/add"
              leftIcon={<Icons.Plus className="w-4 h-4" />}
            >
              Add act
            </ButtonLink>
          )
        }
        showSearch
        data={data}
        isLoading={isLoading}
        query={query}
        setQuery={setQuery}
      />
    </div>
  );
};

export default ActsList;

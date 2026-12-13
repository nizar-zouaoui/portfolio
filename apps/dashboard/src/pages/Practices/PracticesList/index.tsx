import { PRACTICE_STATUS, PracticeJson } from "@nizar-repo/practices-types";
import {
  Button,
  Card,
  CardBody,
  CardFooter,
  CardHeader,
  CardRow,
  ControlledDataTable,
  countLabel,
  PageHeader,
  TableActions,
  TablePrimary,
  TableSecondary,
  TableStack,
} from "@nizar-repo/ui";
import useAccess from "contexts/AuthContext/useAccess";

import SEOHelmet from "components/SEO";

import { WRITE_ALL_PRACTICES } from "helpers/clinicAccess";

import usePracticesList from "./usePracticesList";
import { PracticeStatusBadge } from "../PracticeStatusBadge";
import {
  LoadFailedMessage,
} from "../setupParts";
import usePhoneSize from "../usePhoneSize";

type Practice = PracticeJson;

const PRACTICE_NOUN = ["practice", "practices"] as const;

/** The status, and under it a warning when online booking was not updated. */
const PracticeStatus = ({ practice }: { practice: Practice }) => (
  <>
    <PracticeStatusBadge status={practice.status} />
    {practice.onlineBookingSynced === false && (
      <span className="mt-1 block text-caption text-error">
        Online booking not updated
      </span>
    )}
  </>
);

/** Every practice, for an administrator: name, city, status, suspend or reactivate (flow f15). */
const PracticesList = () => {
  const { can } = useAccess();
  const canChangeStatus = can(WRITE_ALL_PRACTICES);
  const { phone } = usePhoneSize();
  const {
    data,
    isLoading,
    loadFailed,
    retry,
    query,
    setQuery,
    toggleStatus,
    retryStatus,
    isStatusLoading,
  } = usePracticesList();

  /** Suspend or Reactivate, and Retry after a failed online-booking update. */
  const actions = (row: Practice) => {
    const active = row.status === PRACTICE_STATUS.ACTIVE;
    const size = phone ? "lg" : "sm";
    return (
      <>
        <Button
          type="button"
          disabled={isStatusLoading}
          variant={
            active
              ? phone
                ? "destructive-outline"
                : "destructive-quiet"
              : phone
                ? "secondary"
                : "quiet"
          }
          size={size}
          full={phone}
          aria-label={`${active ? "Suspend" : "Reactivate"} ${row.name}`}
          onClick={() => toggleStatus(row._id, row.name, row.status)}
        >
          {active ? "Suspend" : "Reactivate"}
        </Button>
        {row.onlineBookingSynced === false && (
          <Button
            type="button"
            disabled={isStatusLoading}
            variant="secondary"
            size={size}
            full={phone}
            aria-label={`Retry updating online booking of ${row.name}`}
            onClick={() => retryStatus(row._id, row.status)}
          >
            Retry
          </Button>
        )}
      </>
    );
  };

  const header = (
    <PageHeader
      icon="buildings"
      title="All practices"
      count={
        loadFailed || isLoading
          ? undefined
          : countLabel(data?.totalCount ?? 0, "practice")
      }
    />
  );
  const seo = (
    <SEOHelmet description="Every practice" title="All practices" />
  );

  if (loadFailed && !isLoading)
    return (
      <>
        {seo}
        {header}
        <LoadFailedMessage
          title="The practices could not be loaded"
          text="The list did not load, so it may not be empty. Try again."
          onRetry={retry}
        />
      </>
    );

  return (
    <>
      {seo}
      {header}
      <ControlledDataTable<Practice>
        title="All practices"
        columns={[
          {
            title: "Name",
            rowHeader: true,
            cell: (row) => (
              <TableStack>
                <TablePrimary bold>{row.name}</TablePrimary>
                <TableSecondary>{row.slug}</TableSecondary>
              </TableStack>
            ),
            selector: "name",
            sortable: true,
          },
          {
            title: "City",
            cell: (row) => row.address?.city || "-",
          },
          {
            title: "Status",
            cell: (row) => <PracticeStatus practice={row} />,
            selector: "status",
            sortable: true,
            nowrap: true,
          },
          ...(canChangeStatus
            ? [
                {
                  title: "Actions",
                  actions: true,
                  cell: (row: Practice) => (
                    <TableActions>{actions(row)}</TableActions>
                  ),
                },
              ]
            : []),
        ]}
        keyExtractor={(item) => item._id}
        // The phone's search, filter, cards and count, 16px apart (board f15-01-p).
        className={phone ? "flex flex-col gap-4" : undefined}
        showSearch
        searchLabel="Search practices"
        data={data}
        isLoading={isLoading}
        query={query}
        setQuery={setQuery}
        emptyIcon="buildings"
        emptyStateMessage="No practices."
        itemNoun={PRACTICE_NOUN}
        cardListLabel="All practices"
        renderCard={(row) => (
          <li>
            <Card as="article" padding="none" round>
              <CardHeader title={row.name} />
              <CardBody>
                <CardRow term="Web name">{row.slug}</CardRow>
                <CardRow term="City">{row.address?.city || "-"}</CardRow>
                <CardRow term="Status">
                  <PracticeStatus practice={row} />
                </CardRow>
              </CardBody>
              {canChangeStatus && (
                <CardFooter className="flex-col items-stretch">
                  {actions(row)}
                </CardFooter>
              )}
            </Card>
          </li>
        )}
      />
    </>
  );
};

export default PracticesList;

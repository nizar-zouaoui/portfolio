import { useState } from "react";
import { Link } from "react-router";

import { ACT_DURATION_LIMITS, ActJson } from "@nizar-repo/medical-histories-types";
import {
  Badge,
  Button,
  ButtonLink,
  Card,
  CardBody,
  CardFooter,
  CardHeader,
  CardRow,
  ControlledDataTable,
  countLabel,
  formatPrice,
  Notice,
  PageHeader,
  Switch,
  TablePrimary,
  TableSecondary,
  useIsPhone,
} from "@nizar-repo/ui";

import SEOHelmet from "components/SEO";

import useActsList from "./useActList";
import { formatDuration } from "../Forms/ActForm/actFields";

const DESCRIPTION_PREVIEW_LENGTH = 100;

export const ARCHIVED_ACTS_NOTE =
  "Archived acts are hidden from new appointments and from online booking; the appointments that have them keep them.";

const bookableText = (act: ActJson) =>
  act.bookableOnline ? "Bookable online" : "Not bookable online";

/** A description cut to a preview, with a quiet button that shows all of it. */
const Description = ({ text, phone }: { text: string; phone: boolean }) => {
  const [expanded, setExpanded] = useState(false);
  const isLong = text.length > DESCRIPTION_PREVIEW_LENGTH;
  const shown =
    !isLong || expanded
      ? text
      : `${text.slice(0, DESCRIPTION_PREVIEW_LENGTH)}...`;
  const toggle = isLong && (
    <Button
      type="button"
      variant="quiet"
      size={phone ? "lg" : "sm"}
      aria-expanded={expanded}
      onClick={() => setExpanded((value) => !value)}
    >
      {expanded ? "Show less" : "Read more"}
    </Button>
  );
  if (phone)
    return (
      <>
        {shown}
        {toggle && <br />}
        {toggle}
      </>
    );
  return (
    <>
      <p className="dn-table__text">{shown}</p>
      {toggle}
    </>
  );
};

/**
 * The practice's acts (`/acts`): the table on a desktop, one card per act on
 * a phone; a search, "Show archived", Edit and Archive on an active act and
 * Restore on an archived one (each archive and restore asks first). A failed
 * load says so, with Try again; it never looks like an empty list.
 */
const ActsList = () => {
  const phone = useIsPhone();
  const {
    data,
    isLoading,
    isError,
    refetch,
    isRefetching,
    query,
    setQuery,
    showArchived,
    setShowArchived,
    archiveAct,
    restoreAct,
    isBusy,
  } = useActsList();

  const total = data?.totalCount ?? 0;
  const count =
    isLoading || isError
      ? undefined
      : countLabel(total, showArchived ? "archived act" : "act");
  const noun = showArchived
    ? (["archived act", "archived acts"] as const)
    : (["act", "acts"] as const);

  const addAct = (size: "sm" | "md" | "lg", full = false) => (
    <ButtonLink as={Link} to="/acts/add" icon="plus" size={size} full={full}>
      Add act
    </ButtonLink>
  );

  const actions = (act: ActJson) =>
    act.archived ? (
      <Button
        type="button"
        variant={phone ? "secondary" : "quiet"}
        size={phone ? "lg" : "sm"}
        disabled={isBusy}
        onClick={() => void restoreAct(act._id, act.name)}
      >
        Restore
      </Button>
    ) : (
      <>
        <ButtonLink
          as={Link}
          to={`/acts/edit/${act._id}`}
          variant={phone ? "secondary" : "quiet"}
          size={phone ? "lg" : "sm"}
        >
          Edit
        </ButtonLink>
        <Button
          type="button"
          variant={phone ? "destructive-outline" : "destructive-quiet"}
          size={phone ? "lg" : "sm"}
          disabled={isBusy}
          onClick={() => void archiveAct(act._id, act.name)}
        >
          Archive
        </Button>
      </>
    );

  const showArchivedSwitch = (
    <Switch
      label="Show archived"
      size={phone ? "md" : "sm"}
      checked={showArchived}
      onCheckedChange={setShowArchived}
    />
  );

  return (
    <>
      <SEOHelmet
        description="Medical acts and procedures management for patient care billing."
        title="Acts"
      />

      <PageHeader
        icon="clipboard-list"
        title="Acts"
        count={count}
        actions={addAct(phone ? "lg" : "md", phone)}
      />

      {isError ? (
        <Notice
          tone="error"
          role="alert"
          title="The acts could not be loaded."
          actions={
            <Button
              type="button"
              variant="secondary"
              size={phone ? "lg" : "sm"}
              loading={isRefetching}
              loadingLabel="Trying again..."
              onClick={() => void refetch()}
            >
              Try again
            </Button>
          }
        />
      ) : (
        <>
          {showArchived && !phone && (
            <Notice tone="info">{ARCHIVED_ACTS_NOTE}</Notice>
          )}
          <ControlledDataTable<ActJson>
            className={phone ? "flex flex-col gap-4" : undefined}
            title={showArchived ? "Archived acts" : "Acts"}
            searchLabel="Search acts"
            showSearch
            toolbar={phone ? undefined : showArchivedSwitch}
            phoneBar={
              <>
                {showArchivedSwitch}
                {showArchived && (
                  <Notice tone="info">{ARCHIVED_ACTS_NOTE}</Notice>
                )}
              </>
            }
            columns={[
              {
                title: "Act information",
                selector: "name",
                sortable: true,
                rowHeader: true,
                cell: (act) => (
                  <span className="flex flex-col items-start gap-1">
                    <TablePrimary bold>{act.name}</TablePrimary>
                    <TableSecondary>{bookableText(act)}</TableSecondary>
                    {act.archived && <Badge tone="neutral">Archived</Badge>}
                  </span>
                ),
              },
              {
                title: "Description",
                selector: "description",
                sortable: true,
                cell: (act) => (
                  <Description text={act.description} phone={false} />
                ),
              },
              {
                title: "Price",
                selector: "price",
                sortable: true,
                nowrap: true,
                cell: (act) => (
                  <TablePrimary bold>{formatPrice(act.price)}</TablePrimary>
                ),
              },
              {
                title: "Duration",
                nowrap: true,
                cell: (act) => (
                  <TablePrimary>
                    {formatDuration(
                      act.durationMinutes ?? ACT_DURATION_LIMITS.DEFAULT,
                    )}
                  </TablePrimary>
                ),
              },
              {
                title: "Actions",
                actions: true,
                nowrap: true,
                cell: (act) => (
                  <div className="dn-table__actions">{actions(act)}</div>
                ),
              },
            ]}
            renderCard={(act) => (
              <li>
                <Card
                  as="article"
                  padding="none"
                  round
                  aria-labelledby={`act-${act._id}`}
                >
                  <CardHeader
                    title={act.name}
                    titleId={`act-${act._id}`}
                    badge={
                      act.archived && <Badge tone="neutral">Archived</Badge>
                    }
                  />
                  <CardBody>
                    <CardRow term="Description">
                      <Description text={act.description} phone />
                    </CardRow>
                    <CardRow term="Price">{formatPrice(act.price)}</CardRow>
                    <CardRow term="Duration">
                      {formatDuration(
                        act.durationMinutes ?? ACT_DURATION_LIMITS.DEFAULT,
                      )}
                    </CardRow>
                    <CardRow term="Online">{bookableText(act)}</CardRow>
                  </CardBody>
                  <CardFooter className="flex-wrap">{actions(act)}</CardFooter>
                </Card>
              </li>
            )}
            cardListLabel={showArchived ? "Archived acts" : "Acts"}
            itemNoun={noun}
            keyExtractor={(item) => item._id}
            rowArchived={(act) => !!act.archived}
            emptyIcon="clipboard-list"
            emptyStateMessage={
              showArchived ? "No archived acts." : "No acts yet."
            }
            emptyAction={showArchived ? undefined : addAct(phone ? "lg" : "sm")}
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

export default ActsList;

import { Link } from "react-router";

import { PatientRouteTypes } from "@nizar-repo/patients-types";
import {
  Button,
  ButtonLink,
  ControlledDataTable,
  countLabel,
  formatBirthDate,
  PageHeader,
} from "@nizar-repo/ui";
import Icons from "@nizar-repo/ui/src/components/Icons";

import { SectionIcon } from "components/Layout/sectionIcons";
import SEOHelmet from "components/SEO";
import ShowArchivedSwitch from "components/ShowArchivedSwitch";

import usePatientsList from "./usePatientsList";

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
  } = usePatientsList();

  return (
    <div className="content-wide">
      <SEOHelmet
        description="Comprehensive patient management system for medical practices. View, edit, and manage patient records efficiently."
        title="Patients - Dashboard"
      />

      <PageHeader
        icon={<SectionIcon.patients />}
        title="Patients"
        description={
          showArchived
            ? countLabel(data?.totalCount ?? 0, "archived patient")
            : countLabel(data?.totalCount ?? 0, "patient")
        }
        actions={
          <ButtonLink
            as={Link}
            to="/patients/add"
            leftIcon={<Icons.Plus className="w-4 h-4" />}
          >
            Add patient
          </ButtonLink>
        }
      />
      <div className="mb-6 flex flex-wrap items-center gap-4">
        <ShowArchivedSwitch checked={showArchived} onChange={setShowArchived} />
        {showArchived && (
          <p className="text-sm text-neutral-600 dark:text-neutral-300">
            Archived patients keep their medical history, appointments and
            online account link; open one to see or manage them.
          </p>
        )}
      </div>

      <ControlledDataTable<
        PatientRouteTypes["/patients/"]["GET"]["response"]["items"][number]
      >
        columns={[
          {
            title: "Patient name",
            selector: "fullName",
            sortable: true,
            className: "cell-text",
            cell: (row) => (
              <div className="flex items-center gap-3">
                <div className="w-10 h-10 shrink-0 bg-primary-100 dark:bg-neutral-700 rounded-full flex items-center justify-center">
                  <Icons.User className="w-5 h-5 text-primary-600 dark:text-primary-300" />
                </div>
                <div className="font-semibold text-gray-900 dark:text-white">
                  {row.fullName}
                </div>
              </div>
            ),
          },
          {
            title: "Contact information",
            selector: "phoneNumber",
            sortable: true,
            className: "cell-text",
            cell: (row) => (
              <div className="space-y-1">
                <div className="flex items-center gap-2 text-sm">
                  <Icons.Phone className="w-4 h-4 text-gray-500 dark:text-gray-400" />
                  <span className="text-gray-900 dark:text-white">
                    {row.phoneNumber}
                  </span>
                </div>
                {row.email && (
                  <div className="flex items-center gap-2 text-sm">
                    <Icons.Mail className="w-4 h-4 text-gray-500 dark:text-gray-400" />
                    <span className="text-gray-600 dark:text-gray-300">
                      {row.email}
                    </span>
                  </div>
                )}
              </div>
            ),
          },
          {
            title: "Birth date",
            selector: "birthDate",
            className: "cell-nowrap",
            cell: (row) => {
              const date = new Date(row.birthDate);
              const age = Math.floor(
                (Date.now() - date.getTime()) / (365.25 * 24 * 60 * 60 * 1000),
              );
              return (
                <div className="space-y-1">
                  <div className="flex items-center gap-2 text-sm">
                    <Icons.Calendar className="w-4 h-4 text-gray-500 dark:text-gray-400" />
                    <span className="text-gray-900 dark:text-white">
                      {formatBirthDate(row.birthDate as unknown as string)}
                    </span>
                  </div>
                  <div className="text-xs text-gray-600 dark:text-gray-400">
                    Age: {age} years
                  </div>
                </div>
              );
            },
            sortable: true,
          },
          {
            title: "Actions",
            className: "cell-nowrap",
            cell: (row) => (
              <div className="row-actions flex-nowrap">
                <ButtonLink
                  as={Link}
                  to={`${row._id}/medical-histories`}
                  variant="outline"
                  size="sm"
                >
                  <Icons.Calendar className="w-3 h-3" />
                  Appointments
                </ButtonLink>
                {row.archived ? (
                  <Button
                    disabled={isBusy}
                    variant="outline"
                    size="sm"
                    onClick={() => restorePatient(row._id.toString())}
                    className="flex items-center gap-1"
                  >
                    {isBusy ? (
                      <Icons.LoadingSpinner className="w-3 h-3" />
                    ) : (
                      <Icons.Check className="w-3 h-3" />
                    )}
                    Restore
                  </Button>
                ) : (
                  <>
                    <ButtonLink
                      as={Link}
                      to={`edit/${row._id}`}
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
                      onClick={() =>
                        archivePatient(row._id.toString(), row.fullName)
                      }
                      className="flex items-center gap-1"
                    >
                      {isBusy ? (
                        <Icons.LoadingSpinner className="w-3 h-3" />
                      ) : (
                        <Icons.Delete className="w-3 h-3" />
                      )}
                      Archive
                    </Button>
                  </>
                )}
              </div>
            ),
          },
        ]}
        keyExtractor={(item) => item._id.toString()}
        emptyIcon={<Icons.Users size="lg" />}
        emptyStateMessage={
          showArchived ? "No archived patients." : "No patients yet."
        }
        emptyAction={
          showArchived ? undefined : (
            <ButtonLink
              as={Link}
              to="/patients/add"
              leftIcon={<Icons.Plus className="w-4 h-4" />}
            >
              Add patient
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

export default PatientsList;

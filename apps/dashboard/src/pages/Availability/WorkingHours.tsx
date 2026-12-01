import { FormEvent, useState } from "react";

import { BOOKING_LIMITS } from "@nizar-repo/medical-histories-types";
import {
  Button,
  EmptyState,
  Field,
  FieldError,
  formatBirthDate,
  Loader,
  PageHeader,
  SelectField,
  TextField,
  useConfirm,
} from "@nizar-repo/ui";
import Icons from "@nizar-repo/ui/src/components/Icons";
import useAccess from "contexts/AuthContext/useAccess";

import { SectionIcon } from "components/Layout/sectionIcons";
import PageMessage from "components/PageMessage";
import SEOHelmet from "components/SEO";

import { WRITE_AVAILABILITY } from "helpers/clinicAccess";

import {
  apiFieldErrors,
  nextRange,
  rangeKey,
  timeChoices,
  WEEKDAYS,
} from "./availabilityOptions";
import {
  useBookingSettingsQuery,
  useClosedDays,
  useWeek,
} from "./useAvailability";

const EXCEPTION_FIELDS = ["fromDate", "toDate", "reason"] as const;
type ExceptionField = (typeof EXCEPTION_FIELDS)[number];

/** "12 Jan 2027" for a local date "2027-01-12" (no time zone involved). */
const showDate = (date: string) => formatBirthDate(date);

/**
 * The caller's working hours (ranges per weekday, saved as a whole) and
 * closed days. READ on AVAILABILITY to see them, WRITE to change them.
 */
const WorkingHours = () => {
  const confirm = useConfirm();
  const { can, practiceId } = useAccess();
  const canEdit = can(WRITE_AVAILABILITY);
  const hasPractice = Boolean(practiceId);
  const settings = useBookingSettingsQuery(hasPractice);
  const { week, setWeek, errors, save, isSaving, isLoading, loadFailed } =
    useWeek(hasPractice);
  const closed = useClosedDays(hasPractice);
  const [exception, setException] = useState({
    fromDate: "",
    toDate: "",
    reason: "",
  });
  const [exceptionErrors, setExceptionErrors] = useState<
    Partial<Record<ExceptionField, string>>
  >({});

  if (!hasPractice)
    return (
      <PageMessage
        title="No practice"
        text="Your account is not in a practice yet, so it has no working hours. An administrator places accounts in a practice."
      />
    );
  if (loadFailed || settings.error)
    return (
      <PageMessage
        title="Working hours"
        text="Your working hours could not be loaded."
      />
    );
  if (isLoading || settings.isPending) return <Loader />;

  const timezone = settings.data!.timezone;

  const changeRange = (
    weekday: number,
    index: number,
    key: "startTime" | "endTime",
    value: string,
  ) =>
    setWeek({
      ...week,
      [weekday]: week[weekday].map((range, at) =>
        at === index ? { ...range, [key]: value } : range,
      ),
    });
  const addRange = (weekday: number) =>
    setWeek({
      ...week,
      [weekday]: [...week[weekday], nextRange(week[weekday])],
    });
  const removeRange = (weekday: number, index: number) =>
    setWeek({
      ...week,
      [weekday]: week[weekday].filter((_, at) => at !== index),
    });

  const addException = (event: FormEvent) => {
    event.preventDefault();
    const found: Partial<Record<ExceptionField, string>> = {};
    if (!exception.fromDate) found.fromDate = "Choose the first day";
    if (!exception.toDate) found.toDate = "Choose the last day";
    else if (exception.fromDate && exception.toDate < exception.fromDate)
      found.toDate = "The last day must not be before the first day";
    setExceptionErrors(found);
    if (Object.keys(found).length > 0) return;
    closed.add.mutate(
      {
        fromDate: exception.fromDate,
        toDate: exception.toDate,
        ...(exception.reason.trim() && { reason: exception.reason.trim() }),
      },
      {
        onSuccess: () => setException({ fromDate: "", toDate: "", reason: "" }),
        onError: (error) =>
          setExceptionErrors(
            Object.fromEntries(
              apiFieldErrors(error, EXCEPTION_FIELDS).map(
                ({ name, message }) => [name, message],
              ),
            ),
          ),
      },
    );
  };

  return (
    <div className="content-reading">
      <SEOHelmet
        description="Your working hours"
        title="Working hours - Dashboard"
      />
      <PageHeader
        icon={<SectionIcon.workingHours />}
        title="Working hours"
        description="Your weekly hours and the days you are closed."
      />
      <div className="space-y-8">
        <section
          aria-labelledby="week-heading"
          className="unified-form-container"
        >
          <div>
            <h2 id="week-heading" className="section-title">
              Weekly hours
            </h2>
            <p className="mt-1 text-sm text-neutral-600 dark:text-neutral-300">
              Times are in the practice&apos;s time zone ({timezone}). Saving
              replaces your whole week.
            </p>
          </div>

          <div className="space-y-4">
            {WEEKDAYS.map(({ weekday, name }) => (
              <div
                key={weekday}
                role="group"
                aria-label={name}
                className="flex flex-col gap-2 border-b border-neutral-200 dark:border-neutral-700 pb-3"
              >
                <div className="flex items-center justify-between">
                  <h3 className="subsection-title">{name}</h3>
                  {canEdit && (
                    <Button
                      type="button"
                      variant="outline"
                      size="sm"
                      aria-label={`Add a range on ${name}`}
                      onClick={() => addRange(weekday)}
                    >
                      + Add range
                    </Button>
                  )}
                </div>
                {week[weekday].length === 0 && (
                  <p className="text-sm text-neutral-500 dark:text-neutral-400">
                    Closed
                  </p>
                )}
                {week[weekday].map((range, index) => {
                  const error = errors[rangeKey(weekday, index)];
                  const label = `${name} range ${index + 1}`;
                  return (
                    <div key={index} className="space-y-1">
                      <div className="flex items-center gap-2">
                        <SelectField
                          aria-label={`${label} start`}
                          className="w-28"
                          value={range.startTime}
                          disabled={!canEdit}
                          invalid={!!error}
                          aria-describedby={
                            error
                              ? `range-${weekday}-${index}-error`
                              : undefined
                          }
                          onChange={(event) =>
                            changeRange(
                              weekday,
                              index,
                              "startTime",
                              event.target.value,
                            )
                          }
                        >
                          {timeChoices(range.startTime).map((time) => (
                            <option key={time} value={time}>
                              {time}
                            </option>
                          ))}
                        </SelectField>
                        <span aria-hidden="true">to</span>
                        <SelectField
                          aria-label={`${label} end`}
                          className="w-28"
                          value={range.endTime}
                          disabled={!canEdit}
                          invalid={!!error}
                          aria-describedby={
                            error
                              ? `range-${weekday}-${index}-error`
                              : undefined
                          }
                          onChange={(event) =>
                            changeRange(
                              weekday,
                              index,
                              "endTime",
                              event.target.value,
                            )
                          }
                        >
                          {timeChoices(range.endTime).map((time) => (
                            <option key={time} value={time}>
                              {time}
                            </option>
                          ))}
                        </SelectField>
                        {canEdit && (
                          <Button
                            type="button"
                            variant="error-outline"
                            size="sm"
                            aria-label={`Remove ${label}`}
                            onClick={() => removeRange(weekday, index)}
                          >
                            Remove
                          </Button>
                        )}
                      </div>
                      {error && (
                        <FieldError id={`range-${weekday}-${index}`}>
                          {error}
                        </FieldError>
                      )}
                    </div>
                  );
                })}
              </div>
            ))}
          </div>

          {canEdit && (
            <div className="unified-form-actions">
              <Button
                type="button"
                variant={isSaving ? "outline" : "primary"}
                disabled={isSaving}
                onClick={save}
              >
                {isSaving ? (
                  <>
                    <Icons.LoadingSpinner className="w-4 h-4" />
                    Saving...
                  </>
                ) : (
                  <>
                    <Icons.Save className="w-4 h-4" />
                    Save working hours
                  </>
                )}
              </Button>
            </div>
          )}
        </section>

        <section
          aria-labelledby="closed-heading"
          className="unified-form-container"
        >
          <div>
            <h2 id="closed-heading" className="section-title">
              Closed days
            </h2>
            <p className="mt-1 text-sm text-neutral-600 dark:text-neutral-300">
              No appointment can be offered on these days. The reason is for
              your practice only; patients never see it.
            </p>
          </div>

          {closed.isLoading ? (
            <Loader />
          ) : closed.exceptions.length === 0 ? (
            <EmptyState compact icon={<Icons.Calendar size="lg" />}>
              No closed days.
            </EmptyState>
          ) : (
            <ul aria-label="Closed days" className="space-y-2 mb-6">
              {closed.exceptions.map((entry) => {
                const id = entry._id.toString();
                const period =
                  entry.fromDate === entry.toDate
                    ? showDate(entry.fromDate)
                    : `${showDate(entry.fromDate)} to ${showDate(entry.toDate)}`;
                return (
                  <li
                    key={id}
                    className="flex items-center justify-between gap-3"
                  >
                    <span className="text-gray-900 dark:text-white">
                      {period}
                      {entry.reason && (
                        <span className="text-neutral-500 dark:text-neutral-400">
                          {" "}
                          ({entry.reason})
                        </span>
                      )}
                    </span>
                    {canEdit && (
                      <Button
                        type="button"
                        variant="error-outline"
                        size="sm"
                        aria-label={`Remove closed period ${period}`}
                        disabled={closed.remove.isPending}
                        onClick={async () => {
                          if (
                            await confirm({
                              title: "Remove this closed period?",
                              message: `Remove the closed period ${period}? This cannot be undone.`,
                              confirmLabel: "Remove",
                              destructive: true,
                            })
                          )
                            closed.remove.mutate(id);
                        }}
                      >
                        Remove
                      </Button>
                    )}
                  </li>
                );
              })}
            </ul>
          )}

          {canEdit && (
            <form
              onSubmit={addException}
              noValidate
              className="grid gap-4 sm:grid-cols-2"
            >
              {(
                [
                  ["fromDate", "First day", "date"],
                  ["toDate", "Last day", "date"],
                ] as const
              ).map(([field, label, type]) => (
                <Field
                  key={field}
                  id={`exception-${field}`}
                  label={label}
                  error={exceptionErrors[field]}
                >
                  <TextField
                    id={`exception-${field}`}
                    type={type}
                    value={exception[field]}
                    invalid={!!exceptionErrors[field]}
                    aria-describedby={
                      exceptionErrors[field]
                        ? `exception-${field}-error`
                        : undefined
                    }
                    onChange={(event) =>
                      setException({
                        ...exception,
                        [field]: event.target.value,
                      })
                    }
                  />
                </Field>
              ))}
              <Field
                className="sm:col-span-2"
                id="exception-reason"
                label="Reason (optional)"
                error={exceptionErrors.reason}
              >
                <TextField
                  id="exception-reason"
                  type="text"
                  maxLength={BOOKING_LIMITS.EXCEPTION_REASON_MAX}
                  value={exception.reason}
                  invalid={!!exceptionErrors.reason}
                  aria-describedby={
                    exceptionErrors.reason
                      ? "exception-reason-error"
                      : undefined
                  }
                  onChange={(event) =>
                    setException({ ...exception, reason: event.target.value })
                  }
                />
              </Field>
              <div className="unified-form-actions sm:col-span-2">
                <Button
                  type="submit"
                  variant="primary"
                  disabled={closed.add.isPending}
                >
                  Add closed period
                </Button>
              </div>
            </form>
          )}
        </section>
      </div>
    </div>
  );
};

export default WorkingHours;

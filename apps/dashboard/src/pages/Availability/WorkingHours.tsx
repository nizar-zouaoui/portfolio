import { FormEvent, useState } from "react";
import { FaClock } from "react-icons/fa";

import { BOOKING_LIMITS } from "@nizar-repo/medical-histories-types";
import { Button, Loader } from "@nizar-repo/ui";
import Icons from "@nizar-repo/ui/src/components/Icons";
import useAccess from "contexts/AuthContext/useAccess";
import usePageHeaderInit from "contexts/PageHeaderContext/usePageHeaderInit";

import SEOHelmet from "components/SEO";

import { WRITE_AVAILABILITY } from "helpers/clinicAccess";
import confirmDelete from "helpers/confirmDelete";

import {
  apiFieldErrors,
  gridTimes,
  nextRange,
  rangeKey,
  WEEKDAYS,
} from "./availabilityOptions";
import { Notice } from "./Notice";
import { useBookingSettingsQuery, useClosedDays, useWeek } from "./useAvailability";

const selectClass =
  "rounded-lg px-2 py-1.5 text-sm border border-neutral-300 bg-white text-neutral-900 dark:border-neutral-600 dark:bg-neutral-800 dark:text-neutral-100 disabled:opacity-60";
const inputClass =
  "block w-full rounded-lg px-3 py-2 text-sm border border-neutral-300 bg-white text-neutral-900 dark:border-neutral-600 dark:bg-neutral-800 dark:text-neutral-100";
const labelClass = "block mb-1 text-sm font-medium text-neutral-700 dark:text-neutral-300";
const errorClass = "text-sm text-error-600 dark:text-error-400";

const EXCEPTION_FIELDS = ["fromDate", "toDate", "reason"] as const;
type ExceptionField = (typeof EXCEPTION_FIELDS)[number];

/** "12 Jan 2027" for a local date "2027-01-12" (no time zone involved). */
const showDate = (date: string) => {
  const [year, month, day] = date.split("-").map(Number);
  return new Date(Date.UTC(year, month - 1, day)).toLocaleDateString("en-GB", {
    day: "numeric",
    month: "short",
    year: "numeric",
    timeZone: "UTC",
  });
};

/**
 * The caller's working hours (ranges per weekday, saved as a whole) and
 * closed days. READ on AVAILABILITY to see them, WRITE to change them.
 */
const WorkingHours = () => {
  usePageHeaderInit({
    title: "Working hours",
    description: "Your weekly hours and the days you are closed.",
    icon: <FaClock />,
  });
  const { can, practiceId } = useAccess();
  const canEdit = can(WRITE_AVAILABILITY);
  const hasPractice = Boolean(practiceId);
  const settings = useBookingSettingsQuery(hasPractice);
  const slotMinutes = settings.data?.slotMinutes ?? 30;
  const { week, setWeek, errors, save, isSaving, isLoading, loadFailed } = useWeek(
    hasPractice,
    slotMinutes
  );
  const closed = useClosedDays(hasPractice);
  const [exception, setException] = useState({ fromDate: "", toDate: "", reason: "" });
  const [exceptionErrors, setExceptionErrors] = useState<Partial<Record<ExceptionField, string>>>(
    {}
  );

  if (!hasPractice)
    return (
      <Notice
        title="No practice"
        text="Your account is not in a practice yet, so it has no working hours. An administrator places accounts in a practice."
      />
    );
  if (loadFailed || settings.error)
    return <Notice title="Working hours" text="Your working hours could not be loaded." />;
  if (isLoading || settings.isPending) return <Loader />;

  const times = gridTimes(slotMinutes);
  const timezone = settings.data!.timezone;

  const changeRange = (weekday: number, index: number, key: "startTime" | "endTime", value: string) =>
    setWeek({
      ...week,
      [weekday]: week[weekday].map((range, at) => (at === index ? { ...range, [key]: value } : range)),
    });
  const addRange = (weekday: number) =>
    setWeek({ ...week, [weekday]: [...week[weekday], nextRange(week[weekday], slotMinutes)] });
  const removeRange = (weekday: number, index: number) =>
    setWeek({ ...week, [weekday]: week[weekday].filter((_, at) => at !== index) });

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
              apiFieldErrors(error, EXCEPTION_FIELDS).map(({ name, message }) => [name, message])
            )
          ),
      }
    );
  };

  return (
    <div className="max-w-3xl mx-auto px-6 py-8 space-y-10">
      <SEOHelmet description="Your working hours" title="Working hours - Dashboard" />

      <section aria-labelledby="week-heading" className="unified-form-container">
        <div className="unified-form-header">
          <FaClock className="w-8 h-8 text-primary-600" />
          <div>
            <h2 id="week-heading" className="text-2xl font-bold text-gray-900 dark:text-white">
              Weekly hours
            </h2>
            <p className="text-gray-600 dark:text-gray-400">
              Times are in the practice&apos;s time zone ({timezone}), on its {slotMinutes}-minute
              grid. Saving replaces your whole week.
            </p>
          </div>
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
                <h3 className="font-semibold text-gray-900 dark:text-white">{name}</h3>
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
                <p className="text-sm text-neutral-500 dark:text-neutral-400">Closed</p>
              )}
              {week[weekday].map((range, index) => {
                const error = errors[rangeKey(weekday, index)];
                const label = `${name} range ${index + 1}`;
                return (
                  <div key={index} className="space-y-1">
                    <div className="flex items-center gap-2">
                      <select
                        aria-label={`${label} start`}
                        className={selectClass}
                        value={range.startTime}
                        disabled={!canEdit}
                        aria-invalid={!!error}
                        onChange={(event) => changeRange(weekday, index, "startTime", event.target.value)}
                      >
                        {[...new Set([...times, range.startTime])].sort().map((time) => (
                          <option key={time} value={time}>
                            {time}
                          </option>
                        ))}
                      </select>
                      <span aria-hidden="true">to</span>
                      <select
                        aria-label={`${label} end`}
                        className={selectClass}
                        value={range.endTime}
                        disabled={!canEdit}
                        aria-invalid={!!error}
                        onChange={(event) => changeRange(weekday, index, "endTime", event.target.value)}
                      >
                        {[...new Set([...times, range.endTime])].sort().map((time) => (
                          <option key={time} value={time}>
                            {time}
                          </option>
                        ))}
                      </select>
                      {canEdit && (
                        <Button
                          type="button"
                          variant="outline"
                          size="sm"
                          aria-label={`Remove ${label}`}
                          onClick={() => removeRange(weekday, index)}
                        >
                          Remove
                        </Button>
                      )}
                    </div>
                    {error && (
                      <p role="alert" className={errorClass}>
                        {error}
                      </p>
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
              size="lg"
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

      <section aria-labelledby="closed-heading" className="unified-form-container">
        <h2 id="closed-heading" className="text-2xl font-bold text-gray-900 dark:text-white">
          Closed days
        </h2>
        <p className="text-gray-600 dark:text-gray-400 mb-4">
          No appointment can be offered on these days. The reason is for your practice only; patients
          never see it.
        </p>

        {closed.isLoading ? (
          <Loader />
        ) : closed.exceptions.length === 0 ? (
          <p className="text-sm text-neutral-500 dark:text-neutral-400">No closed days.</p>
        ) : (
          <ul aria-label="Closed days" className="space-y-2 mb-6">
            {closed.exceptions.map((entry) => {
              const id = entry._id.toString();
              const period =
                entry.fromDate === entry.toDate
                  ? showDate(entry.fromDate)
                  : `${showDate(entry.fromDate)} to ${showDate(entry.toDate)}`;
              return (
                <li key={id} className="flex items-center justify-between gap-3">
                  <span className="text-gray-900 dark:text-white">
                    {period}
                    {entry.reason && (
                      <span className="text-neutral-500 dark:text-neutral-400"> ({entry.reason})</span>
                    )}
                  </span>
                  {canEdit && (
                    <Button
                      type="button"
                      variant="outline"
                      size="sm"
                      aria-label={`Remove closed period ${period}`}
                      disabled={closed.remove.isPending}
                      onClick={() => {
                        if (confirmDelete(`the closed period ${period}`)) closed.remove.mutate(id);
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
          <form onSubmit={addException} noValidate className="grid gap-4 sm:grid-cols-2">
            {(
              [
                ["fromDate", "First day", "date"],
                ["toDate", "Last day", "date"],
              ] as const
            ).map(([field, label, type]) => (
              <div key={field}>
                <label htmlFor={`exception-${field}`} className={labelClass}>
                  {label}
                </label>
                <input
                  id={`exception-${field}`}
                  type={type}
                  className={inputClass}
                  value={exception[field]}
                  aria-invalid={!!exceptionErrors[field]}
                  onChange={(event) => setException({ ...exception, [field]: event.target.value })}
                />
                {exceptionErrors[field] && (
                  <p role="alert" className={errorClass}>
                    {exceptionErrors[field]}
                  </p>
                )}
              </div>
            ))}
            <div className="sm:col-span-2">
              <label htmlFor="exception-reason" className={labelClass}>
                Reason (optional)
              </label>
              <input
                id="exception-reason"
                type="text"
                maxLength={BOOKING_LIMITS.EXCEPTION_REASON_MAX}
                className={inputClass}
                value={exception.reason}
                aria-invalid={!!exceptionErrors.reason}
                onChange={(event) => setException({ ...exception, reason: event.target.value })}
              />
              {exceptionErrors.reason && (
                <p role="alert" className={errorClass}>
                  {exceptionErrors.reason}
                </p>
              )}
            </div>
            <div className="sm:col-span-2">
              <Button type="submit" variant="primary" disabled={closed.add.isPending}>
                Add closed period
              </Button>
            </div>
          </form>
        )}
      </section>
    </div>
  );
};

export default WorkingHours;

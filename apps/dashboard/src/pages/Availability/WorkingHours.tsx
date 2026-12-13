import { FormEvent, useState } from "react";

import { BOOKING_LIMITS } from "@nizar-repo/medical-histories-types";
import {
  Button,
  Field,
  Fields,
  Form,
  FormActions,
  formatDateWithWeekday,
  FormBody,
  FormHeader,
  FormRow,
  FormSection,
  PageHeader,
  TextField,
  useConfirm,
} from "@nizar-repo/ui";
import useAccess from "contexts/AuthContext/useAccess";

import SEOHelmet from "components/SEO";

import { WRITE_AVAILABILITY } from "helpers/clinicAccess";

import {
  apiFieldErrors,
  minutesOf,
  nextRange,
  Range,
  rangeKey,
  WEEKDAYS,
} from "./availabilityOptions";
import {
  useBookingSettingsQuery,
  useClosedDays,
  useWeek,
} from "./useAvailability";
import {
  ClosedDaysList,
  type ClosedPeriod,
  type HoursDay,
  HoursWeek,
  type InvalidBoxes,
} from "./WorkingHoursEditor";
import {
  CancelLink,
  LoadFailedMessage,
  NoPracticeMessage,
  PageLoading,
} from "../Practices/setupParts";
import usePhoneSize from "../Practices/usePhoneSize";

const EXCEPTION_FIELDS = ["fromDate", "toDate", "reason"] as const;
type ExceptionField = (typeof EXCEPTION_FIELDS)[number];

const WEEK_TITLE_ID = "working-hours-title";
const CLOSED_TITLE_ID = "closed-days-title";
const ADD_TITLE_ID = "closed-days-add";

/** "Thu 24 Dec 2026" for a local date "2026-12-24" (no time zone shift). */
const showDate = (date: string) =>
  formatDateWithWeekday(`${date.slice(0, 10)}T12:00:00Z`, "UTC");

/** The period of a closed entry: one day, or "first day to last day". */
const closedPeriodLabel = (fromDate: string, toDate: string) =>
  fromDate.slice(0, 10) === toDate.slice(0, 10)
    ? showDate(fromDate)
    : `${showDate(fromDate)} to ${showDate(toDate)}`;

/**
 * Which time box of a range an error marks: the empty or wrong ones for a
 * missing or off-step time, the end otherwise (the preview's rule); both for
 * an error the API gives without saying which.
 */
const invalidBoxesOf = (range: Range, message: string): InvalidBoxes => {
  const start = minutesOf(range.startTime);
  const end = minutesOf(range.endTime);
  const bad = (value: number, check: (value: number) => boolean) =>
    isNaN(value) || check(value);
  const pick = (startBad: boolean, endBad: boolean): InvalidBoxes =>
    startBad && !endBad ? "start" : endBad && !startBad ? "end" : "both";
  if (message === "Choose a start and an end")
    return pick(isNaN(start), isNaN(end));
  if (/clock times/.test(message)) {
    const offStep = (value: number) => value % 5 !== 0;
    return pick(bad(start, offStep), bad(end, offStep));
  }
  if (/end must be after|overlap/.test(message)) return "end";
  return "both";
};

/**
 * The caller's working hours (ranges per weekday, saved as a whole) and
 * closed days (flow f13-03). READ on AVAILABILITY to see them, WRITE to
 * change them.
 */
const WorkingHours = () => {
  const confirm = useConfirm();
  const { can, practiceId } = useAccess();
  const canEdit = can(WRITE_AVAILABILITY);
  const hasPractice = Boolean(practiceId);
  const { size } = usePhoneSize();
  const settings = useBookingSettingsQuery(hasPractice);
  const {
    week,
    setWeek,
    errors,
    save,
    isSaving,
    isLoading,
    loadFailed,
    retry,
  } = useWeek(hasPractice);
  const closed = useClosedDays(hasPractice);
  const [exception, setException] = useState({
    fromDate: "",
    toDate: "",
    reason: "",
  });
  const [exceptionErrors, setExceptionErrors] = useState<
    Partial<Record<ExceptionField, string>>
  >({});

  const seo = (
    <SEOHelmet description="Your working hours" title="Working hours" />
  );
  if (!hasPractice)
    return (
      <>
        {seo}
        <NoPracticeMessage text="Your account is not in a practice yet, so it has no working hours. An administrator places accounts in a practice." />
      </>
    );
  if (loadFailed || settings.error)
    return (
      <>
        {seo}
        <LoadFailedMessage
          title="Working hours"
          text="Your working hours could not be loaded."
          onRetry={() => {
            retry();
            void settings.refetch();
          }}
        />
      </>
    );
  if (isLoading || settings.isPending)
    return (
      <>
        {seo}
        <PageLoading />
      </>
    );

  const timezone = settings.data!.timezone;

  const changeRange = (
    weekday: number,
    index: number,
    key: keyof Range,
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

  const days: HoursDay[] = WEEKDAYS.map(({ weekday, name }) => {
    const ranges = week[weekday] ?? [];
    const index = ranges.findIndex((_, at) => errors[rangeKey(weekday, at)]);
    const message = index >= 0 ? errors[rangeKey(weekday, index)] : undefined;
    return {
      key: weekday,
      name,
      ranges,
      ...(message && {
        error: {
          index,
          message,
          invalid: invalidBoxesOf(ranges[index], message),
        },
      }),
    };
  });

  const periods: ClosedPeriod[] = closed.exceptions.map((entry) => ({
    id: entry._id,
    period: closedPeriodLabel(entry.fromDate, entry.toDate),
    reason: entry.reason || undefined,
  }));

  const removePeriod = async ({ id, period }: ClosedPeriod) => {
    if (
      await confirm({
        title: "Remove this closed period?",
        message: `Remove the closed period ${period}? This cannot be undone.`,
        confirmLabel: "Remove",
        destructive: true,
        icon: "alert",
      })
    )
      closed.remove.mutate(id);
  };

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

  const dateField = (field: "fromDate" | "toDate", label: string) => {
    const id = `exception-${field}`;
    const error = exceptionErrors[field];
    return (
      <Field id={id} label={label} error={error}>
        <TextField
          id={id}
          type="date"
          size={size}
          value={exception[field]}
          invalid={!!error}
          aria-describedby={error ? `${id}-error` : undefined}
          onChange={(event) =>
            setException({ ...exception, [field]: event.target.value })
          }
        />
      </Field>
    );
  };

  return (
    <>
      {seo}
      <PageHeader
        icon="clock"
        title="Working hours"
        count="When patients can be booked, and the days your practice is closed."
      />
      <div className="flex w-full flex-col gap-6">
        <Form
          titleId={WEEK_TITLE_ID}
          className="max-w-content-reading"
          onSubmit={(event) => {
            event.preventDefault();
            save();
          }}
        >
          <FormHeader
            title="Working hours"
            titleId={WEEK_TITLE_ID}
            description={`Times are in the practice's time zone (${timezone}). Saving replaces your whole week.`}
          />
          <HoursWeek
            days={days}
            readOnly={!canEdit}
            onTimeChange={changeRange}
            onAdd={addRange}
            onRemove={removeRange}
          />
          {canEdit && (
            <FormActions>
              <CancelLink />
              <Button
                type="submit"
                loading={isSaving}
                loadingLabel="Saving..."
              >
                Save working hours
              </Button>
            </FormActions>
          )}
        </Form>

        <Form
          titleId={CLOSED_TITLE_ID}
          className="max-w-content-reading"
          onSubmit={addException}
        >
          <FormHeader
            title="Closed days"
            titleId={CLOSED_TITLE_ID}
            description="No appointment can be offered on these days. The reason is for your practice only; patients never see it."
          />
          <FormBody>
            {closed.isLoading ? (
              <PageLoading />
            ) : (
              <ClosedDaysList
                periods={periods}
                readOnly={!canEdit}
                removing={closed.remove.isPending}
                onRemove={(entry) => void removePeriod(entry)}
              />
            )}
            {canEdit && (
              <FormSection title="Add a closed period" titleId={ADD_TITLE_ID}>
                <Fields>
                  <FormRow>
                    {dateField("fromDate", "First day")}
                    {dateField("toDate", "Last day")}
                  </FormRow>
                  <Field
                    id="exception-reason"
                    label="Reason"
                    optional
                    error={exceptionErrors.reason}
                  >
                    <TextField
                      id="exception-reason"
                      type="text"
                      size={size}
                      maxLength={BOOKING_LIMITS.EXCEPTION_REASON_MAX}
                      value={exception.reason}
                      invalid={!!exceptionErrors.reason}
                      aria-describedby={
                        exceptionErrors.reason
                          ? "exception-reason-error"
                          : undefined
                      }
                      onChange={(event) =>
                        setException({
                          ...exception,
                          reason: event.target.value,
                        })
                      }
                    />
                  </Field>
                </Fields>
              </FormSection>
            )}
          </FormBody>
          {canEdit && (
            <FormActions>
              <Button
                type="submit"
                loading={closed.add.isPending}
                loadingLabel="Adding..."
              >
                Add closed period
              </Button>
            </FormActions>
          )}
        </Form>
      </div>
    </>
  );
};

export default WorkingHours;

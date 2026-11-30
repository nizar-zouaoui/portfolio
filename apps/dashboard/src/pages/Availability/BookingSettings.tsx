import { useEffect } from "react";
import { Controller, useForm } from "react-hook-form";
import { FaCalendarCheck } from "react-icons/fa";

import {
  BOOKING_LIMITS,
  SLOT_MINUTES_CHOICES,
} from "@nizar-repo/medical-histories-types";
import { Button, Loader } from "@nizar-repo/ui";
import Icons from "@nizar-repo/ui/src/components/Icons";
import useAccess from "contexts/AuthContext/useAccess";
import usePageHeaderInit from "contexts/PageHeaderContext/usePageHeaderInit";

import SEOHelmet from "components/SEO";

import { WRITE_AVAILABILITY } from "helpers/clinicAccess";

import {
  apiFieldErrors,
  BookingSettingsFormValues,
  ONLINE_BOOKING_EXPLANATION,
  ONLINE_BOOKING_NOT_YET,
  SETTINGS_FIELDS,
  timeZoneGroups,
  toSettingsBody,
  toSettingsFormValues,
} from "./availabilityOptions";
import { Notice } from "./Notice";
import { useBookingSettingsQuery, useSaveBookingSettings } from "./useAvailability";

const fieldClass =
  "block w-full rounded-lg px-3 py-2 text-sm border border-neutral-300 bg-white text-neutral-900 dark:border-neutral-600 dark:bg-neutral-800 dark:text-neutral-100 disabled:opacity-60";
const labelClass = "block mb-1 text-sm font-medium text-neutral-700 dark:text-neutral-300";
const helpClass = "text-xs text-neutral-500 dark:text-neutral-400";
const errorClass = "text-sm text-error-600 dark:text-error-400";

const wholeNumber = (min: number, max: number, what: string) => (value: string) =>
  (/^\d+$/.test(value.trim()) && Number(value) >= min && Number(value) <= max) ||
  `${what} must be a whole number from ${min} to ${max}`;

/** The practice's booking settings, shared by its doctors. */
const BookingSettings = () => {
  usePageHeaderInit({
    title: "Booking settings",
    description: "How patients will book your practice online.",
    icon: <FaCalendarCheck />,
  });
  const { can, practiceId } = useAccess();
  const canEdit = can(WRITE_AVAILABILITY);
  const hasPractice = Boolean(practiceId);
  const { data: settings, isPending, error } = useBookingSettingsQuery(hasPractice);
  const form = useForm<BookingSettingsFormValues>();
  const { register, reset, setError, handleSubmit, formState, control } = form;
  useEffect(() => {
    if (settings) reset(toSettingsFormValues(settings));
  }, [settings, reset]);
  const save = useSaveBookingSettings((saveError) => {
    for (const { name, message } of apiFieldErrors(saveError, SETTINGS_FIELDS))
      setError(name, { type: "server", message });
  });

  if (!hasPractice)
    return (
      <Notice
        title="No practice"
        text="Your account is not in a practice yet, so it has no booking settings. An administrator places accounts in a practice."
      />
    );
  if (error) return <Notice title="Booking settings" text="The settings could not be loaded." />;
  if (isPending || !settings) return <Loader />;

  const errors = formState.errors;
  const fieldError = (name: keyof BookingSettingsFormValues) =>
    errors[name]?.message ? (
      <p id={`${name}-error`} role="alert" className={errorClass}>
        {errors[name]?.message}
      </p>
    ) : null;

  return (
    <div className="max-w-2xl mx-auto px-6 py-8">
      <SEOHelmet description="Your practice's booking settings" title="Booking settings - Dashboard" />
      <form
        onSubmit={handleSubmit((values) => save.mutate(toSettingsBody(values)))}
        className="unified-form-container"
        noValidate
      >
        <div className="unified-form-header">
          <FaCalendarCheck className="w-8 h-8 text-primary-600" />
          <div>
            <h2 className="text-2xl font-bold text-gray-900 dark:text-white">Booking settings</h2>
            <p className="text-gray-600 dark:text-gray-400">
              These settings apply to every doctor of your practice.
            </p>
          </div>
        </div>

        {settings.practiceSuspended && (
          <p role="status" className="mb-4 rounded-lg bg-warning-50 dark:bg-warning-900/30 p-3 text-sm">
            Your practice is suspended by an administrator: online booking stays off until it is
            reactivated.
          </p>
        )}

        <div className="space-y-6">
          <div>
            <label htmlFor="timezone" className={labelClass}>
              Time zone
            </label>
            <select
              id="timezone"
              className={fieldClass}
              disabled={!canEdit}
              aria-invalid={!!errors.timezone}
              {...register("timezone", { required: "Choose a time zone" })}
            >
              {timeZoneGroups(settings.timezone).map(({ region, zones }) => (
                <optgroup key={region} label={region}>
                  {zones.map((zone) => (
                    <option key={zone} value={zone}>
                      {zone.replace(/_/g, " ")}
                    </option>
                  ))}
                </optgroup>
              ))}
            </select>
            <p className={helpClass}>Working hours and free times are in this time zone.</p>
            {fieldError("timezone")}
          </div>

          <div>
            <label htmlFor="slotMinutes" className={labelClass}>
              Slot length
            </label>
            <select
              id="slotMinutes"
              className={fieldClass}
              disabled={!canEdit}
              aria-invalid={!!errors.slotMinutes}
              {...register("slotMinutes")}
            >
              {SLOT_MINUTES_CHOICES.map((minutes) => (
                <option key={minutes} value={String(minutes)}>
                  {minutes} minutes
                </option>
              ))}
            </select>
            <p className={helpClass}>
              Free times start on this grid, counted from midnight. A new length is refused while
              working hours of your practice do not fit it.
            </p>
            {fieldError("slotMinutes")}
          </div>

          {(
            [
              [
                "horizonDays",
                "How far ahead (days)",
                BOOKING_LIMITS.HORIZON_DAYS_MIN,
                BOOKING_LIMITS.HORIZON_DAYS_MAX,
                "How many days ahead patients can book.",
              ],
              [
                "minNoticeMinutes",
                "Minimum notice (minutes)",
                BOOKING_LIMITS.MIN_NOTICE_MINUTES_MIN,
                BOOKING_LIMITS.MIN_NOTICE_MINUTES_MAX,
                "The earliest a booking can start, counted from now. 120 is two hours.",
              ],
              [
                "cancellationDeadlineHours",
                "Cancellation deadline (hours)",
                BOOKING_LIMITS.CANCELLATION_DEADLINE_HOURS_MIN,
                BOOKING_LIMITS.CANCELLATION_DEADLINE_HOURS_MAX,
                "Patients can cancel until this many hours before the appointment.",
              ],
            ] as const
          ).map(([name, label, min, max, help]) => (
            <div key={name}>
              <label htmlFor={name} className={labelClass}>
                {label}
              </label>
              <input
                id={name}
                type="number"
                inputMode="numeric"
                min={min}
                max={max}
                step={1}
                className={fieldClass}
                disabled={!canEdit}
                aria-invalid={!!errors[name]}
                {...register(name, { validate: wholeNumber(min, max, label.replace(/ \(.*\)$/, "")) })}
              />
              <p className={helpClass}>{help}</p>
              {fieldError(name)}
            </div>
          ))}

          <div className="space-y-1">
            <Controller
              name="onlineBookingEnabled"
              control={control}
              render={({ field }) => (
                <label className="flex items-center gap-3 text-sm font-medium text-neutral-700 dark:text-neutral-300">
                  <input
                    type="checkbox"
                    role="switch"
                    checked={!!field.value}
                    onChange={(event) => field.onChange(event.target.checked)}
                    onBlur={field.onBlur}
                    disabled={!canEdit}
                    aria-checked={!!field.value}
                    aria-describedby="online-booking-help"
                    className="h-5 w-9 accent-primary-600"
                  />
                  Online booking
                </label>
              )}
            />
            <p id="online-booking-help" className={helpClass}>
              {ONLINE_BOOKING_EXPLANATION} {ONLINE_BOOKING_NOT_YET}
            </p>
            {fieldError("onlineBookingEnabled")}
          </div>
        </div>

        {canEdit && (
          <div className="unified-form-actions">
            <Button
              type="submit"
              variant={save.isPending ? "outline" : "primary"}
              size="lg"
              disabled={save.isPending}
            >
              {save.isPending ? (
                <>
                  <Icons.LoadingSpinner className="w-4 h-4" />
                  Saving...
                </>
              ) : (
                <>
                  <Icons.Save className="w-4 h-4" />
                  Save settings
                </>
              )}
            </Button>
          </div>
        )}
      </form>
    </div>
  );
};

export default BookingSettings;

import { useEffect } from "react";
import { Controller, useForm } from "react-hook-form";
import { FaCalendarCheck } from "react-icons/fa";

import { BOOKING_LIMITS } from "@nizar-repo/medical-histories-types";
import {
  Button,
  Field,
  Loader,
  PageHeader,
  SelectField,
  SwitchField,
  TextField,
} from "@nizar-repo/ui";
import Icons from "@nizar-repo/ui/src/components/Icons";
import useAccess from "contexts/AuthContext/useAccess";

import SEOHelmet from "components/SEO";

import { WRITE_AVAILABILITY } from "helpers/clinicAccess";

import {
  apiFieldErrors,
  BookingSettingsFormValues,
  ONLINE_BOOKING_EXPLANATION,
  ONLINE_BOOKING_WHERE,
  SETTINGS_FIELDS,
  timeZoneGroups,
  toSettingsBody,
  toSettingsFormValues,
} from "./availabilityOptions";
import { Notice } from "./Notice";
import {
  useBookingSettingsQuery,
  useSaveBookingSettings,
} from "./useAvailability";

const wholeNumber =
  (min: number, max: number, what: string) => (value: string) =>
    (/^\d+$/.test(value.trim()) &&
      Number(value) >= min &&
      Number(value) <= max) ||
    `${what} must be a whole number from ${min} to ${max}`;

/** The practice's booking settings, shared by its doctors. */
const BookingSettings = () => {
  const { can, practiceId } = useAccess();
  const canEdit = can(WRITE_AVAILABILITY);
  const hasPractice = Boolean(practiceId);
  const {
    data: settings,
    isPending,
    error,
  } = useBookingSettingsQuery(hasPractice);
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
  if (error)
    return (
      <Notice
        title="Booking settings"
        text="The settings could not be loaded."
      />
    );
  if (isPending || !settings) return <Loader />;

  const errors = formState.errors;
  const fieldError = (name: keyof BookingSettingsFormValues) =>
    errors[name]?.message;

  return (
    <div className="content-form">
      <SEOHelmet
        description="Your practice's booking settings"
        title="Booking settings - Dashboard"
      />
      <PageHeader
        icon={<FaCalendarCheck />}
        title="Booking settings"
        description="These settings apply to every doctor of your practice."
      />
      <form
        onSubmit={handleSubmit((values) => save.mutate(toSettingsBody(values)))}
        className="unified-form-container"
        noValidate
      >
        {settings.practiceSuspended && (
          <p
            role="status"
            className="mb-4 rounded-lg bg-warning-50 dark:bg-warning-900/30 p-3 text-sm"
          >
            Your practice is suspended by an administrator: online booking stays
            off until it is reactivated.
          </p>
        )}

        <div className="space-y-6">
          <Field
            id="timezone"
            label="Time zone"
            help="Working hours and free times are in this time zone."
            error={fieldError("timezone")}
          >
            <SelectField
              id="timezone"
              disabled={!canEdit}
              invalid={!!errors.timezone}
              aria-describedby={
                errors.timezone ? "timezone-error" : "timezone-help"
              }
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
            </SelectField>
          </Field>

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
            <Field
              key={name}
              id={name}
              label={label}
              help={help}
              error={fieldError(name)}
            >
              <TextField
                id={name}
                type="number"
                inputMode="numeric"
                min={min}
                max={max}
                step={1}
                disabled={!canEdit}
                invalid={!!errors[name]}
                aria-describedby={
                  errors[name] ? `${name}-error` : `${name}-help`
                }
                {...register(name, {
                  validate: wholeNumber(
                    min,
                    max,
                    label.replace(/ \(.*\)$/, ""),
                  ),
                })}
              />
            </Field>
          ))}

          <Controller
            name="onlineBookingEnabled"
            control={control}
            render={({ field }) => (
              <SwitchField
                id="online-booking"
                label="Online booking"
                help={`${ONLINE_BOOKING_EXPLANATION} ${ONLINE_BOOKING_WHERE}`}
                error={fieldError("onlineBookingEnabled")}
                checked={!!field.value}
                onChange={(event) => field.onChange(event.target.checked)}
                onBlur={field.onBlur}
                disabled={!canEdit}
              />
            )}
          />
        </div>

        {canEdit && (
          <div className="unified-form-actions">
            <Button
              type="submit"
              variant={save.isPending ? "outline" : "primary"}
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

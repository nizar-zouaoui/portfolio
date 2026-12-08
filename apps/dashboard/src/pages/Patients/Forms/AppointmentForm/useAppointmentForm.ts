import { useEffect, useMemo, useRef } from "react";
import { useForm, useWatch } from "react-hook-form";

import { AppointmentRouteTypes } from "@nizar-repo/medical-histories-types";
import {
  APPOINTMENT_STATUS,
  DEFAULT_APPOINTMENT_MINUTES,
  PAYMENT_STATUS,
} from "@nizar-repo/medical-histories-types/enums";
import { PaginatedResult } from "@nizar-repo/shared-types/PaginationTypes";
import { formatPrice } from "@nizar-repo/ui";
import { addMinutes, differenceInMinutes, format } from "date-fns";

export type AddAppointmentType =
  AppointmentRouteTypes["/appointments/:medicalHistoryId"]["POST"]["body"];

export type EditAppointmentType =
  AppointmentRouteTypes["/appointments/:id"]["PATCH"]["body"];

/**
 * An appointment as the API answers it (JSON: dates are strings), as far as
 * the form reads it.
 */
export type StoredAppointment = Pick<
  AppointmentRouteTypes["/appointments/:id"]["GET"]["response"],
  "status" | "notes" | "acts" | "confirmedPrice" | "paymentStatus"
> & { startsAt: Date | string; endsAt: Date | string };

/**
 * An act the form offers, as far as the form reads it: the API answers JSON,
 * so the id is a string (the SDK's type still names a Mongo ObjectId).
 */
export type ActChoice = {
  _id: { toString(): string };
  name: string;
  price: number;
};

/** The durations the form offers, in minutes. */
export const DURATION_CHOICES = [15, 30, 45, 60, 90, 120] as const;

/** What the form holds: a local start, a duration and the other fields. */
export type AppointmentFormValues = {
  /** Local date and time, as a datetime-local input holds it. */
  startsAt: string;
  /** Minutes, as the duration select holds it. */
  duration: string;
  status: APPOINTMENT_STATUS;
  notes?: string;
  acts: { id: string; teeth?: string }[];
  confirmedPrice: number;
  paymentStatus: PAYMENT_STATUS;
};

/**
 * What the form starts with: a stored appointment's values, or for a new one
 * everything but the payment status, which the user picks.
 */
type InitialFormValues = Omit<AppointmentFormValues, "paymentStatus"> & {
  paymentStatus?: PAYMENT_STATUS;
};

type FormProps = {
  defaultValues?: StoredAppointment;
  /** A new appointment's proposed start (an ISO date-time, from the URL); ignored when editing. */
  initialStart?: string | null;
  onSubmit: (body: AddAppointmentType | EditAppointmentType) => void;
  acts: PaginatedResult<ActChoice>;
};

/** A date as a datetime-local input shows it, in local time. */
export const toDateTimeInputValue = (date: Date | string) =>
  format(new Date(date), "yyyy-MM-dd'T'HH:mm");

/** The next quarter of an hour from now: the start a new appointment proposes. */
const nextQuarterHour = (now = new Date()) => {
  const start = new Date(now);
  start.setSeconds(0, 0);
  return addMinutes(start, 15 - (start.getMinutes() % 15));
};

/**
 * The start a new appointment proposes: `initialStart` when it is a valid
 * date-time (the Calendar passes the time that was clicked), else the next
 * quarter of an hour. The form's own rules still apply to it.
 */
export const proposedStart = (
  initialStart?: string | null,
  now = new Date(),
) => {
  const given = initialStart ? new Date(initialStart) : null;
  return given && !Number.isNaN(given.getTime()) ? given : nextQuarterHour(now);
};

/** The form values of a stored appointment. */
export const toFormValues = (
  appointment: StoredAppointment,
): AppointmentFormValues => ({
  startsAt: toDateTimeInputValue(appointment.startsAt),
  duration: String(
    differenceInMinutes(
      new Date(appointment.endsAt),
      new Date(appointment.startsAt),
    ),
  ),
  status: appointment.status,
  notes: appointment.notes,
  acts: appointment.acts.map(({ id, teeth }) => ({ id, teeth })),
  confirmedPrice: appointment.confirmedPrice,
  paymentStatus: appointment.paymentStatus,
});

/** The start and end the API expects, from a local start and a duration. */
export const toTimes = (startsAt: string, duration: string) => {
  const start = new Date(startsAt);
  return {
    startsAt: start,
    endsAt: addMinutes(start, Number(duration)),
  };
};

/**
 * Cleans what the form holds before it is submitted: a number for the price,
 * and for each procedure only the act id and, when given, the teeth (the form
 * state of an existing appointment also carries database fields).
 */
export const cleanAppointmentValues = <
  T extends Partial<Pick<AddAppointmentType, "acts" | "confirmedPrice">>,
>(
  values: T,
): T => {
  const cleaned = { ...values } as Record<string, unknown>;
  if (values.confirmedPrice !== undefined && values.confirmedPrice !== null)
    cleaned.confirmedPrice = Number(values.confirmedPrice);
  if (values.acts)
    cleaned.acts = values.acts.map(({ id, teeth }) => ({
      id,
      ...(teeth ? { teeth } : {}),
    }));
  return cleaned as T;
};

/** The body of a new appointment: every field, with the times as dates. */
export const toCreateBody = ({
  startsAt,
  duration,
  ...rest
}: AppointmentFormValues): AddAppointmentType =>
  cleanAppointmentValues({ ...rest, ...toTimes(startsAt, duration) });

/**
 * The body of a change: only the fields that changed. A new start or a new
 * duration sends both times, so the end always follows the form.
 */
export const toUpdateBody = (
  values: AppointmentFormValues,
  dirty: Partial<Record<keyof AppointmentFormValues, unknown>>,
): EditAppointmentType => {
  const { startsAt, duration, ...rest } = values;
  const changed = Object.fromEntries(
    Object.entries(rest).filter(([field]) => field in dirty),
  ) as Partial<AppointmentFormValues>;
  return cleanAppointmentValues({
    ...changed,
    ...(dirty.startsAt || dirty.duration ? toTimes(startsAt, duration) : {}),
  }) as EditAppointmentType;
};

/** How an act no longer offered for new appointments is labelled. */
export const ARCHIVED_ACT_SUFFIX = "(archived)";

/**
 * The acts the form offers: the practice's active acts (current name and
 * price), plus each act already on the edited appointment that is not among
 * them (archived, or gone), with the name and price stored on the
 * appointment, so it stays shown and selected and is saved unchanged. The
 * prices are those the total is proposed from.
 */
export const actChoices = (
  acts: PaginatedResult<ActChoice>,
  appointment?: StoredAppointment,
) => {
  const options = acts.items.map((act) => ({
    label: `${act.name} - ${formatPrice(act.price)}`,
    value: act._id.toString(),
  }));
  const prices = new Map(
    acts.items.map((act) => [act._id.toString(), act.price]),
  );
  for (const entry of appointment?.acts ?? []) {
    if (prices.has(entry.id)) continue;
    const name = entry.name ?? "Act no longer available";
    options.push({
      label:
        typeof entry.price === "number"
          ? `${name} - ${formatPrice(entry.price)} ${ARCHIVED_ACT_SUFFIX}`
          : `${name} ${ARCHIVED_ACT_SUFFIX}`,
      value: entry.id,
    });
    prices.set(entry.id, typeof entry.price === "number" ? entry.price : 0);
  }
  return { options, prices };
};

/**
 * Total cost proposed for the chosen acts: the sum of their prices, or 0 for a
 * free appointment.
 */
export const computeConfirmedPrice = (
  chosenActIds: (string | undefined)[],
  prices: Map<string, number>,
  paymentStatus: PAYMENT_STATUS | undefined,
) =>
  paymentStatus === PAYMENT_STATUS.FREE
    ? 0
    : chosenActIds.reduce<number>(
        (sum, id) => sum + (id ? (prices.get(id) ?? 0) : 0),
        0,
      );

const useAppointmentForm = ({
  defaultValues,
  initialStart,
  onSubmit,
  acts,
}: FormProps) => {
  const isEdit = !!defaultValues;
  const initialValues = useMemo<InitialFormValues>(
    () =>
      defaultValues
        ? toFormValues(defaultValues)
        : {
            startsAt: toDateTimeInputValue(proposedStart(initialStart)),
            duration: String(DEFAULT_APPOINTMENT_MINUTES),
            status: APPOINTMENT_STATUS.BOOKED,
            confirmedPrice: 0,
            acts: [],
          },
    [defaultValues, initialStart],
  );
  const initialStartsAt = initialValues.startsAt;

  const formMethods = useForm<AppointmentFormValues>({
    defaultValues: initialValues,
  });

  // A stored duration that is not one of the choices stays selectable.
  const durationChoices = useMemo(() => {
    const minutes: number[] = [...DURATION_CHOICES];
    const stored = Number(initialValues.duration);
    if (stored > 0 && !minutes.includes(stored)) minutes.push(stored);
    return minutes.sort((a, b) => a - b);
  }, [initialValues.duration]);

  const { options: actsOptions, prices } = useMemo(
    () => actChoices(acts, defaultValues),
    [acts, defaultValues],
  );

  // The total follows the chosen acts, and is 0 while the appointment is free.
  // Typing in the field overrides it until the acts or the free status change
  // again. An existing appointment keeps its stored total until then.
  const chosenActs = useWatch({ control: formMethods.control, name: "acts" });
  const paymentStatus = useWatch({
    control: formMethods.control,
    name: "paymentStatus",
  });
  const isFree = paymentStatus === PAYMENT_STATUS.FREE;
  const chosenIds = (chosenActs ?? []).map((act) => act?.id);
  const chosenKey = chosenIds.join(",");
  const proposedPrice = computeConfirmedPrice(
    chosenIds,
    prices,
    isFree ? PAYMENT_STATUS.FREE : undefined,
  );

  const isFirstRun = useRef(true);
  useEffect(() => {
    if (isFirstRun.current) {
      isFirstRun.current = false;
      if (isEdit) return;
    }
    formMethods.setValue("confirmedPrice", proposedPrice, {
      shouldDirty: true,
    });
    // chosenKey and isFree stand for the choices proposedPrice is computed from
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [chosenKey, isFree]);

  // Creating sends every field (a start left at its default is not "dirty"
  // but is still required); editing sends only what changed. dirtyFields is
  // read while rendering, which subscribes the form to it.
  const { dirtyFields } = formMethods.formState;
  const handleSubmit = formMethods.handleSubmit((values) =>
    onSubmit(isEdit ? toUpdateBody(values, dirtyFields) : toCreateBody(values)),
  );

  return {
    formMethods,
    handleSubmit,
    isEdit,
    initialStartsAt,
    isFree,
    durationChoices,
    actsOptions,
  };
};

export default useAppointmentForm;

import { useEffect, useMemo, useRef } from "react";
import { SubmitHandler, useForm, useWatch } from "react-hook-form";

import { LeanActDocument } from "@nizar-repo/medical-histories-types";
import { AppointmentRouteTypes } from "@nizar-repo/medical-histories-types";
import { PAYMENT_STATUS } from "@nizar-repo/medical-histories-types/enums";
import { PaginatedResult } from "@nizar-repo/shared-types/PaginationTypes";

import { omitUnchangedFormFields } from "helpers/omitUnchangedFormFields";

export type AddAppointmentType =
  AppointmentRouteTypes["/appointments/:medicalHistoryId"]["POST"]["body"];

export type EditAppointmentType =
  AppointmentRouteTypes["/appointments/:id"]["PATCH"]["body"];
type FormProps = {
  defaultValues?: EditAppointmentType;
  onSubmit: SubmitHandler<AddAppointmentType>;
  acts: PaginatedResult<LeanActDocument>;
};

const toDateInputValue = (date: Date | string) =>
  new Date(date).toISOString().split("T")[0];

/**
 * Cleans what the form holds before it is submitted: a number for the price,
 * and for each procedure only the act id and, when given, the teeth (the form
 * state of an existing appointment also carries database fields).
 */
export const cleanAppointmentValues = <
  T extends Partial<AddAppointmentType> | EditAppointmentType,
>(
  values: T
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

/**
 * Total cost proposed for the chosen acts: the sum of their prices, or 0 for a
 * free appointment.
 */
export const computeConfirmedPrice = (
  chosenActIds: (string | undefined)[],
  prices: Map<string, number>,
  paymentStatus: PAYMENT_STATUS | undefined
) =>
  paymentStatus === PAYMENT_STATUS.FREE
    ? 0
    : chosenActIds.reduce<number>(
        (sum, id) => sum + (id ? (prices.get(id) ?? 0) : 0),
        0
      );

const useAppointmentForm = ({ defaultValues, onSubmit, acts }: FormProps) => {
  const isEdit = !!defaultValues;
  const initialDate = defaultValues?.date
    ? toDateInputValue(defaultValues.date)
    : toDateInputValue(new Date());

  const formMethods = useForm<AddAppointmentType>({
    defaultValues: {
      ...(isEdit ? {} : { confirmedPrice: 0, acts: [] }),
      ...defaultValues,
      date: initialDate as unknown as Date,
    },
  });

  const prices = useMemo(
    () => new Map(acts.items.map((act) => [act._id.toString(), act.price])),
    [acts]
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
    isFree ? PAYMENT_STATUS.FREE : undefined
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

  // Creating sends every field (a date left at its default is not "dirty" but
  // is still required); editing sends only what changed.
  const submit: SubmitHandler<AddAppointmentType> = (data) =>
    onSubmit(cleanAppointmentValues(data));
  const handleSubmit = formMethods.handleSubmit(
    isEdit
      ? omitUnchangedFormFields(formMethods.formState.dirtyFields, submit)
      : submit
  );

  return {
    formMethods,
    handleSubmit,
    isEdit,
    initialDate,
    isFree,
  };
};

export default useAppointmentForm;

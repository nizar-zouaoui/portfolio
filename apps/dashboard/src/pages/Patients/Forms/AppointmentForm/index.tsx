import React, { useId } from "react";
import { FormProvider, useFieldArray } from "react-hook-form";
import { Link } from "react-router";

import {
  APPOINTMENT_STATUS,
  PAYMENT_STATUS,
} from "@nizar-repo/medical-histories-types/enums";
import { PaginatedResult } from "@nizar-repo/shared-types/PaginationTypes";
import {
  Button,
  ButtonLink,
  FieldError,
  Fields,
  Form,
  FormActions,
  formatPrice,
  FormBody,
  FormHeader,
  FormRow,
  FormSection,
  FormTip,
  IconButton,
  Input,
  PAYMENT_STATUS_LABELS,
  RadioGroup,
  Select,
  Textarea,
  useIsPhone,
} from "@nizar-repo/ui";
import { format } from "date-fns";

import {
  APPOINTMENT_GUIDELINES,
  appointmentStatusLabel,
  durationLabel,
  NOTES_MAX_LENGTH,
} from "./labels";
import useAppointmentForm, {
  ActChoice,
  AddAppointmentType,
  EditAppointmentType,
  StoredAppointment,
} from "./useAppointmentForm";

type IAppointmentFormProps = {
  /** The stored appointment when editing. */
  defaultValues?: StoredAppointment;
  /** A new appointment's proposed start (an ISO date-time), for example from the Calendar. */
  initialStart?: string | null;
  /** Gets the whole body when creating, only what changed when editing. */
  onSubmit: (body: AddAppointmentType | EditAppointmentType) => void;
  loading: boolean;
  acts: PaginatedResult<ActChoice>;
  /** The form's title: "Appointment" (new) or the appointment's start (edit). */
  title?: React.ReactNode;
  /** The line under the title: the patient's name. */
  description?: React.ReactNode;
  /** Where "Cancel" leads without saving: the patient's appointments. */
  cancelHref?: string;
};

// In the board's order: Paid, Pending, Free.
const paymentStatusOptions = [
  PAYMENT_STATUS.PAID,
  PAYMENT_STATUS.PENDING,
  PAYMENT_STATUS.FREE,
].map((status) => ({
  label: PAYMENT_STATUS_LABELS[status],
  value: status,
}));

const statusOptions = Object.values(APPOINTMENT_STATUS).map((status) => ({
  label: appointmentStatusLabel(status),
  value: status,
}));

/**
 * The appointment form (boards f09-02, f09-02a, f09-04): a FormLayout card
 * with the sections "Time and status", "Medical procedures", "Payment" and
 * "Notes", "Cancel" beside "Save appointment", and the guidelines beside the
 * form (under it on a phone).
 */
const AppointmentForm: React.FC<IAppointmentFormProps> = ({
  defaultValues,
  initialStart,
  onSubmit,
  loading,
  acts,
  title = "Appointment",
  description,
  cancelHref = "/patients",
}) => {
  const {
    formMethods,
    handleSubmit,
    isEdit,
    initialStartsAt,
    isFree,
    durationChoices,
    actsOptions,
  } = useAppointmentForm({
    defaultValues,
    initialStart,
    onSubmit,
    acts,
  });
  const id = useId();
  const phone = useIsPhone();
  const size = phone ? "lg" : "md";

  const { fields, append, remove } = useFieldArray({
    control: formMethods.control,
    name: "acts",
    rules: {
      required: "Add at least one medical procedure",
    },
  });
  const actsError = formMethods.formState.errors.acts?.root?.message;

  // Today's date in YYYY-MM-DD format, local time
  const today = format(new Date(), "yyyy-MM-dd");

  const durationOptions = durationChoices.map((minutes) => ({
    label: durationLabel(minutes),
    value: String(minutes),
  }));

  return (
    <div className="flex flex-col gap-6 lg:flex-row lg:items-start lg:gap-8">
      <div className="w-full max-w-content-form">
        <FormProvider {...formMethods}>
          <Form onSubmit={handleSubmit} titleId={`${id}-title`}>
            <FormHeader title={title} titleId={`${id}-title`} description={description} />
            <FormBody>
              <FormSection title="Time and status" titleId={`${id}-time`}>
                <Fields>
                  <Input
                    control={formMethods.control}
                    name="startsAt"
                    label="Appointment start"
                    displayName="Start"
                    placeholder="Select appointment date and time"
                    autoComplete="off"
                    type="datetime-local"
                    icon="clock"
                    size={size}
                    rules={{
                      required: "Appointment start is required",
                      validate: (value) => {
                        if (typeof value !== "string") return true;
                        // An existing appointment keeps its start, even a past one.
                        if (isEdit && value === initialStartsAt) return true;
                        // Any time today is fine; an earlier day is not.
                        return (
                          value.slice(0, 10) >= today ||
                          "Appointment date cannot be in the past"
                        );
                      },
                    }}
                    help="Select the date and time the appointment starts"
                  />
                  <FormRow>
                    <Select
                      control={formMethods.control}
                      name="duration"
                      label="Duration"
                      size={size}
                      options={durationOptions}
                      rules={{ required: "Duration is required" }}
                    />
                    <Select
                      control={formMethods.control}
                      name="status"
                      label="Status"
                      size={size}
                      options={statusOptions}
                      rules={{ required: "Status is required" }}
                    />
                  </FormRow>
                </Fields>
              </FormSection>

              <FormSection title="Medical procedures" titleId={`${id}-acts`}>
                <Fields>
                  {fields.map((field, index) => (
                    <div
                      key={field.id}
                      role="group"
                      aria-labelledby={`${id}-p${index}`}
                      className="flex flex-col gap-3 rounded-12 border border-border bg-surface-muted p-4"
                    >
                      <div className="flex items-center justify-between gap-3">
                        <p className="text-label m-0" id={`${id}-p${index}`}>
                          Procedure {index + 1}
                        </p>
                        <IconButton
                          label={`Remove procedure ${index + 1}`}
                          icon="trash"
                          variant="destructive-quiet"
                          size={phone ? "lg" : "md"}
                          onClick={() => remove(index)}
                        />
                      </div>
                      <FormRow>
                        {/* One act per procedure: the value is the act id */}
                        <Select
                          control={formMethods.control}
                          name={`acts.${index}.id`}
                          label={`Medical act ${index + 1}`}
                          size={size}
                          options={actsOptions}
                          placeholder="Select medical act"
                          rules={{ required: "Medical act is required" }}
                        />
                        <Input
                          control={formMethods.control}
                          name={`acts.${index}.teeth`}
                          label={`Affected teeth ${index + 1}`}
                          displayName="Teeth"
                          placeholder="e.g., 24, 25-26"
                          size={size}
                          rules={{
                            pattern: {
                              value: /^[\d\s\-,]+$/,
                              message:
                                "Use only numbers, spaces, hyphens, and commas",
                            },
                            maxLength: {
                              value: 50,
                              message: "Teeth notation too long",
                            },
                          }}
                        />
                      </FormRow>
                    </div>
                  ))}

                  <Button
                    type="button"
                    variant="secondary"
                    icon="plus"
                    size={size}
                    full
                    onClick={() => append({ id: "", teeth: "" })}
                  >
                    Add medical procedure
                  </Button>

                  {actsError && <FieldError id={`${id}-acts-list`}>{actsError}</FieldError>}

                  <p className="dn-field__help m-0">
                    Add all medical procedures that will be performed during this
                    appointment
                  </p>
                </Fields>
              </FormSection>

              <FormSection title="Payment" titleId={`${id}-payment`}>
                <Fields>
                  <RadioGroup
                    control={formMethods.control}
                    name="paymentStatus"
                    label="Payment status"
                    layout="horizontal"
                    options={paymentStatusOptions}
                    help="Choose the payment status for this appointment"
                    rules={{
                      required: "Payment status is required",
                    }}
                  />
                  <Input
                    control={formMethods.control}
                    name="confirmedPrice"
                    label="Total cost (DT)"
                    displayName="Confirmed price"
                    placeholder="0.00"
                    autoComplete="off"
                    type="number"
                    size={size}
                    rules={{
                      required: "Total cost is required",
                      min: {
                        value: 0,
                        message: "Cost cannot be negative",
                      },
                      max: {
                        value: 99999.99,
                        message: "Cost is too high",
                      },
                    }}
                    help={
                      isFree
                        ? `Set to ${formatPrice(0)} for a free appointment; you can still change it`
                        : "Calculated from the selected acts; you can still change it"
                    }
                  />
                </Fields>
              </FormSection>

              <FormSection title="Notes" titleId={`${id}-notes`}>
                <Fields>
                  <Textarea
                    control={formMethods.control}
                    name="notes"
                    label="Appointment notes"
                    placeholder="Enter any relevant notes or observations..."
                    rows={4}
                    maxLength={NOTES_MAX_LENGTH}
                    showCount
                    rules={{
                      required: "Appointment notes are required",
                      minLength: {
                        value: 10,
                        message: "Notes must be at least 10 characters",
                      },
                      maxLength: {
                        value: NOTES_MAX_LENGTH,
                        message: "Notes must not exceed 1000 characters",
                      },
                    }}
                    help="Describe the patient's condition, symptoms, or treatment plan"
                  />
                </Fields>
              </FormSection>
            </FormBody>

            <FormActions>
              <ButtonLink as={Link} to={cancelHref} variant="secondary" size={size}>
                Cancel
              </ButtonLink>
              <Button
                type="submit"
                size={size}
                loading={loading}
                loadingLabel={isEdit ? "Updating..." : "Scheduling..."}
              >
                Save appointment
              </Button>
            </FormActions>
          </Form>
        </FormProvider>
      </div>
      <FormTip
        title="Appointment guidelines:"
        items={APPOINTMENT_GUIDELINES}
        className="lg:w-1/3"
      />
    </div>
  );
};

export default AppointmentForm;

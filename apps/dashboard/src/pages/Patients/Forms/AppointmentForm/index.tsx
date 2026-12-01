import { FormProvider, useFieldArray } from "react-hook-form";

import { LeanActDocument } from "@nizar-repo/medical-histories-types";
import {
  APPOINTMENT_STATUS,
  PAYMENT_STATUS,
} from "@nizar-repo/medical-histories-types/enums";
import { PaginatedResult } from "@nizar-repo/shared-types/PaginationTypes";
import { Button, Input, RadioInput, Select } from "@nizar-repo/ui";
import Icons from "@nizar-repo/ui/src/components/Icons";
import { format } from "date-fns";

import { appointmentStatusLabel, durationLabel } from "./labels";
import useAppointmentForm, {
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
  acts: PaginatedResult<LeanActDocument>;
};

const paymentStatusOptions = Object.values(PAYMENT_STATUS).map((status) => ({
  label: status.charAt(0).toUpperCase() + status.slice(1).toLowerCase(),
  value: status,
}));

const statusOptions = Object.values(APPOINTMENT_STATUS).map((status) => ({
  label: appointmentStatusLabel(status),
  value: status,
}));

const AppointmentForm: React.FC<IAppointmentFormProps> = ({
  defaultValues,
  initialStart,
  onSubmit,
  loading,
  acts,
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
    <FormProvider {...formMethods}>
      <form
        onSubmit={handleSubmit}
        noValidate
        className="unified-form-container max-w-4xl mx-auto"
      >
        {/* Form Header */}
        <div className="unified-form-header">
          <Icons.Calendar className="w-8 h-8 text-primary-600" />
          <div>
            <h2 className="text-2xl font-bold text-gray-900 dark:text-white">
              {isEdit ? "Edit Appointment" : "Schedule New Appointment"}
            </h2>
            <p className="text-gray-600 dark:text-gray-400">
              {isEdit
                ? "Update appointment details and medical acts"
                : "Create a new patient appointment with medical procedures"}
            </p>
          </div>
        </div>

        {/* Form Fields Grid */}
        <div className="grid grid-cols-1 lg:grid-cols-2 gap-8">
          {/* Left Column - Basic Info */}
          <div className="space-y-6">
            <Input
              control={formMethods.control}
              name="startsAt"
              label="Appointment Start"
              displayName="Start"
              placeholder="Select appointment date and time"
              autoComplete="off"
              type="datetime-local"
              size="lg"
              leftIcon={<Icons.Clock className="w-4 h-4" />}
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
              helpText="Select the date and time the appointment starts"
            />

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              <div>
                <Select
                  control={formMethods.control}
                  name="duration"
                  label="Duration"
                  options={durationOptions}
                  rules={{ required: "Duration is required" }}
                />
              </div>
              <div>
                <Select
                  control={formMethods.control}
                  name="status"
                  label="Status"
                  options={statusOptions}
                  rules={{ required: "Status is required" }}
                />
              </div>
            </div>

            <div className="space-y-2">
              <div className="p-4 border border-neutral-200 dark:border-neutral-700 rounded-lg bg-neutral-50 dark:bg-neutral-800">
                <RadioInput
                  control={formMethods.control}
                  name="paymentStatus"
                  label="Payment Status"
                  options={paymentStatusOptions}
                  rules={{
                    required: "Payment status is required",
                  }}
                />
              </div>
              <p className="text-sm text-neutral-600 dark:text-neutral-400">
                Choose the payment status for this appointment
              </p>
            </div>

            <Input
              control={formMethods.control}
              name="confirmedPrice"
              label="Total Cost"
              displayName="Confirmed Price"
              placeholder="0.00"
              autoComplete="off"
              type="number"
              size="lg"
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
              helpText={
                isFree
                  ? "Set to $0.00 for a free appointment; you can still change it"
                  : "Calculated from the selected acts; you can still change it"
              }
            />
          </div>

          {/* Right Column - Notes and Acts */}
          <div className="space-y-6">
            <Input
              control={formMethods.control}
              name="notes"
              label="Appointment Notes"
              displayName="Notes"
              placeholder="Enter any relevant notes or observations..."
              autoComplete="off"
              type="textarea"
              size="lg"
              leftIcon={<Icons.Document className="w-4 h-4" />}
              rules={{
                required: "Appointment notes are required",
                minLength: {
                  value: 10,
                  message: "Notes must be at least 10 characters",
                },
                maxLength: {
                  value: 1000,
                  message: "Notes must not exceed 1000 characters",
                },
              }}
              helpText="Describe the patient's condition, symptoms, or treatment plan"
            />

            {/* Medical Acts Section */}
            <section className="space-y-4" aria-labelledby="procedures-heading">
              <h3
                id="procedures-heading"
                className="flex items-center gap-2 text-sm font-medium text-neutral-700 dark:text-neutral-300"
              >
                <Icons.Heart className="w-4 h-4 text-neutral-500" />
                Medical Procedures
              </h3>

              <div className="space-y-4">
                {fields.map((field, index) => (
                  <div
                    key={field.id}
                    className="p-6 border border-neutral-200 dark:border-neutral-700 rounded-lg bg-neutral-50 dark:bg-neutral-800 transition-all duration-200 hover:shadow-xs"
                  >
                    <div className="flex justify-between items-center mb-4">
                      <h4 className="text-sm font-medium text-neutral-700 dark:text-neutral-300">
                        Procedure #{index + 1}
                      </h4>
                      <Button
                        type="button"
                        variant="error"
                        size="sm"
                        onClick={() => remove(index)}
                        aria-label={`Remove procedure ${index + 1}`}
                        className="flex items-center gap-1"
                      >
                        <Icons.Delete className="w-3 h-3" />
                        Remove
                      </Button>
                    </div>

                    <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                      {/* One act per procedure: the value is the act id */}
                      <Select
                        control={formMethods.control}
                        name={`acts.${index}.id`}
                        label={`Medical Act ${index + 1}`}
                        options={actsOptions}
                        placeholder="Select medical act"
                        rules={{ required: "Medical act is required" }}
                      />
                      <Input
                        control={formMethods.control}
                        name={`acts.${index}.teeth`}
                        label={`Affected Teeth ${index + 1}`}
                        displayName="Teeth"
                        placeholder="e.g., 24, 25-26"
                        size="lg"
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
                    </div>
                  </div>
                ))}

                <Button
                  type="button"
                  variant="outline"
                  size="lg"
                  onClick={() => append({ id: "", teeth: "" })}
                  className="w-full flex items-center justify-center gap-2 border-dashed border-2"
                >
                  <Icons.Plus className="w-4 h-4" />
                  Add Medical Procedure
                </Button>
              </div>

              {actsError && (
                <p
                  role="alert"
                  className="text-sm text-error-600 dark:text-error-400"
                >
                  {actsError}
                </p>
              )}

              <p className="text-sm text-gray-600 dark:text-gray-400">
                Add all medical procedures that will be performed during this
                appointment
              </p>
            </section>
          </div>
        </div>

        {/* Form Actions */}
        <div className="unified-form-actions">
          <Button
            type="button"
            variant="outline"
            size="lg"
            disabled={loading}
            onClick={() => formMethods.reset()}
            className="flex items-center gap-2"
          >
            <Icons.XCircle className="w-4 h-4" />
            Reset Form
          </Button>

          <Button
            type="submit"
            variant={loading ? "outline" : "primary"}
            size="lg"
            disabled={loading}
            className="flex items-center gap-2 min-w-[140px]"
          >
            {loading ? (
              <>
                <Icons.LoadingSpinner className="w-4 h-4" />
                {isEdit ? "Updating..." : "Scheduling..."}
              </>
            ) : (
              <>
                <Icons.Save className="w-4 h-4" />
                {isEdit ? "Update Appointment" : "Schedule Appointment"}
              </>
            )}
          </Button>
        </div>

        {/* Form Help */}
        <div className="unified-form-help">
          <Icons.InformationCircle className="w-5 h-5 text-info-500 shrink-0" />
          <div className="text-sm text-gray-600 dark:text-gray-400">
            <p className="font-medium mb-1">Appointment Guidelines:</p>
            <ul className="list-disc list-inside space-y-1">
              <li>
                Select the start and the duration; new appointments cannot be
                on a past day
              </li>
              <li>
                Provide detailed notes about the patient&apos;s condition or
                treatment plan
              </li>
              <li>Add all medical procedures that will be performed</li>
              <li>
                Specify affected teeth using standard dental notation (e.g., 24,
                25-26)
              </li>
              <li>
                The total cost is calculated from the selected procedures, and
                you can change it
              </li>
            </ul>
          </div>
        </div>
      </form>
    </FormProvider>
  );
};

export default AppointmentForm;

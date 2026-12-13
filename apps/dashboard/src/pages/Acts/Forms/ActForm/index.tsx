import React from "react";
import { Controller, FormProvider } from "react-hook-form";
import { Link } from "react-router";

import {
  ACT_DURATION_LIMITS,
  ActRouteTypes,
  TIME_STEP_MINUTES,
} from "@nizar-repo/medical-histories-types";
import {
  Button,
  ButtonLink,
  Fields,
  Form,
  FormActions,
  FormBody,
  FormRow,
  FormTip,
  IBasicForm,
  Input,
  Switch,
  Textarea,
  useIsPhone,
} from "@nizar-repo/ui";

import {
  DURATION_HELP,
  DURATION_INVALID_MESSAGE,
  DURATION_REQUIRED_MESSAGE,
  isDuration,
} from "./actFields";
import useActForm from "./useActForm";

export type AddActType = ActRouteTypes["/acts/"]["POST"]["body"];
export type EditActType = ActRouteTypes["/acts/:id"]["PATCH"]["body"];

type IActFormProps = IBasicForm<AddActType> & {
  /** The last failed request: its 422 fields (and a taken name) are shown on their inputs. */
  error?: unknown;
};

export const BOOKABLE_HELP =
  "Patients can choose this procedure when they book online, once your practice switches online booking on.";

const GUIDELINES = [
  "Use clear, professional names that patients can understand",
  "Provide detailed descriptions for insurance and billing purposes",
  "Set competitive pricing based on market standards and costs",
] as const;

/**
 * The form of an act (add and edit): name, description, price and duration
 * side by side, "Bookable online", and the guidelines; Cancel goes back to
 * the acts, "Save act" saves. Every field error shows under its field.
 */
const ActForm: React.FC<IActFormProps> = ({
  defaultValues,
  onSubmit,
  loading,
  error,
}) => {
  const phone = useIsPhone();
  const size = phone ? "lg" : "md";
  const { formMethods, handleSubmit } = useActForm({
    defaultValues,
    onSubmit,
    error,
  });

  return (
    <FormProvider {...formMethods}>
      <Form
        onSubmit={handleSubmit}
        aria-label={defaultValues ? "Edit act" : "Add act"}
      >
        <FormBody>
          <Fields>
            <Input
              control={formMethods.control}
              name="name"
              label="Procedure name"
              defaultValue=""
              placeholder="Enter procedure name (e.g., root canal treatment)"
              autoComplete="off"
              size={size}
              rules={{
                required: "Procedure name is required",
                minLength: {
                  value: 3,
                  message: "Name must be at least 3 characters",
                },
                maxLength: {
                  value: 100,
                  message: "Name must not exceed 100 characters",
                },
                pattern: {
                  value: /^[a-zA-Z0-9\s\-().,&]+$/,
                  message:
                    "Name can only contain letters, numbers, spaces, and basic punctuation",
                },
              }}
              help="Official name of the medical procedure or treatment"
            />

            <Textarea
              control={formMethods.control}
              name="description"
              label="Procedure description"
              defaultValue=""
              rows={4}
              placeholder="Detailed description of the procedure, its purpose, and what it involves..."
              rules={{
                required: "Description is required",
                minLength: {
                  value: 20,
                  message: "Description must be at least 20 characters",
                },
                maxLength: {
                  value: 1000,
                  message: "Description must not exceed 1000 characters",
                },
              }}
              help="Provide a comprehensive description for patient understanding and billing purposes"
            />

            <FormRow>
              <Input
                control={formMethods.control}
                name="price"
                label="Procedure cost"
                defaultValue=""
                placeholder="0.00"
                autoComplete="off"
                type="number"
                size={size}
                rules={{
                  required: "Price is required",
                  min: {
                    value: 0,
                    message: "Price cannot be negative",
                  },
                  max: {
                    value: 99999.99,
                    message: "Price is too high",
                  },
                  validate: (value) => {
                    const numValue = parseFloat(String(value));
                    if (isNaN(numValue)) {
                      return "Please enter a valid price";
                    }
                    // At most 2 decimal places.
                    if (!/^\d+(\.\d{1,2})?$/.test(String(value))) {
                      return "Price can have maximum 2 decimal places";
                    }
                    return true;
                  },
                }}
                help="Standard price for this procedure (can be adjusted per patient)"
              />

              <Input
                control={formMethods.control}
                name="durationMinutes"
                label="Duration (minutes)"
                placeholder="e.g. 30"
                autoComplete="off"
                type="number"
                step={TIME_STEP_MINUTES}
                min={ACT_DURATION_LIMITS.MIN}
                max={ACT_DURATION_LIMITS.MAX}
                size={size}
                rules={{
                  required: DURATION_REQUIRED_MESSAGE,
                  validate: (value) =>
                    isDuration(value) || DURATION_INVALID_MESSAGE,
                }}
                help={DURATION_HELP}
              />
            </FormRow>

            <Controller
              name="bookableOnline"
              control={formMethods.control}
              defaultValue={false}
              render={({ field }) => (
                <Switch
                  id="bookable-online"
                  label="Bookable online"
                  help={BOOKABLE_HELP}
                  checked={!!field.value}
                  onCheckedChange={field.onChange}
                  onBlur={field.onBlur}
                />
              )}
            />
          </Fields>

          <FormTip title="Medical act guidelines" items={GUIDELINES} />
        </FormBody>

        <FormActions>
          <ButtonLink as={Link} to="/acts" variant="secondary" size={size}>
            Cancel
          </ButtonLink>
          <Button
            type="submit"
            size={size}
            icon="check"
            loading={loading}
            loadingLabel="Saving..."
          >
            Save act
          </Button>
        </FormActions>
      </Form>
    </FormProvider>
  );
};

export default ActForm;

import type { ReactNode } from "react";
import {
  Control,
  FieldValues,
  FormProvider,
  useForm,
  UseFormReturn,
} from "react-hook-form";

import { render, type RenderResult } from "@testing-library/react";
import { vi } from "vitest";

type Options<T extends FieldValues> = {
  defaultValues?: Partial<T>;
  onSubmit?: (values: T) => void;
};

/**
 * Renders a form control inside a react-hook-form provider with a
 * "Submit" button, and returns the spy called with the submitted values.
 */
export const renderInForm = <T extends FieldValues = FieldValues>(
  children: (control: Control<T>, form: UseFormReturn<T>) => ReactNode,
  { defaultValues, onSubmit }: Options<T> = {}
): RenderResult & { submitted: (values: T) => void } => {
  const submitted = onSubmit ?? vi.fn();
  const Harness = () => {
    const form = useForm<T>({ defaultValues: defaultValues as never });
    return (
      <FormProvider {...form}>
        <form onSubmit={form.handleSubmit((values) => submitted(values))}>
          {children(form.control, form)}
          <button type="submit">Submit</button>
        </form>
      </FormProvider>
    );
  };
  return { ...render(<Harness />), submitted };
};

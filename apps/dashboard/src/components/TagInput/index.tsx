import { useId, useState } from "react";
import {
  Control,
  Controller,
  FieldError,
  FieldValues,
  get,
  Path,
  useFormContext,
} from "react-hook-form";

import { Button } from "@nizar-repo/ui";

import { addTag } from "./addTag";

type TagInputProps<TFieldValues extends FieldValues> = {
  name: Path<TFieldValues>;
  control: Control<TFieldValues>;
  /** The field's label, also the accessible name of its text box. */
  label: string;
  /** One entry, for the buttons: "speciality" gives "Add speciality". */
  itemLabel: string;
  /** Offered as one-click buttons and in the text box's list; free text is accepted too. */
  suggestions: readonly string[];
  maxCount: number;
  maxLength: number;
  disabled?: boolean;
  helpText?: string;
};

/**
 * A list of short texts (specialities, languages): each entry is shown with
 * a Remove button; a new one is typed (Enter or the Add button) or picked
 * from the suggestions. Duplicates are ignored, whatever their case. The
 * form value is a string[]; the API normalises it again.
 */
const TagInput = <TFieldValues extends FieldValues>({
  name,
  control,
  label,
  itemLabel,
  suggestions,
  maxCount,
  maxLength,
  disabled = false,
  helpText,
}: TagInputProps<TFieldValues>) => {
  const id = useId();
  const inputId = `${id}-input`;
  const listId = `${id}-suggestions`;
  const helpId = `${id}-help`;
  const errorId = `${id}-error`;
  const [draft, setDraft] = useState("");
  const {
    formState: { errors },
  } = useFormContext<TFieldValues>();
  const error: FieldError | undefined = get(errors, name);

  return (
    <Controller
      name={name}
      control={control}
      render={({ field }) => {
        const tags: string[] = Array.isArray(field.value) ? field.value : [];
        const full = tags.length >= maxCount;
        const add = (value: string) => {
          if (full) return;
          field.onChange(addTag(tags, value.slice(0, maxLength)));
          setDraft("");
        };
        const remove = (tag: string) => field.onChange(tags.filter((t) => t !== tag));
        const remaining = suggestions.filter(
          (suggestion) => addTag(tags, suggestion) !== tags
        );

        return (
          <div className="space-y-2">
            <label
              htmlFor={inputId}
              className="block text-sm font-medium text-neutral-700 dark:text-neutral-300"
            >
              {label}
            </label>

            {tags.length > 0 && (
              <ul aria-label={`Chosen ${label.toLowerCase()}`} className="flex flex-wrap gap-2">
                {tags.map((tag) => (
                  <li
                    key={tag}
                    className="inline-flex items-center gap-1 rounded-md bg-primary-100 dark:bg-primary-800 text-primary-800 dark:text-primary-100 px-2 py-1 text-sm"
                  >
                    {tag}
                    {!disabled && (
                      <button
                        type="button"
                        aria-label={`Remove ${tag}`}
                        onClick={() => remove(tag)}
                        className="ml-1 rounded-sm px-1 hover:bg-primary-200 dark:hover:bg-primary-700"
                      >
                        ×
                      </button>
                    )}
                  </li>
                ))}
              </ul>
            )}

            {!disabled && (
              <>
                <div className="flex gap-2">
                  <input
                    id={inputId}
                    list={listId}
                    value={draft}
                    maxLength={maxLength}
                    disabled={full}
                    placeholder={full ? `At most ${maxCount}` : `Type a ${itemLabel}`}
                    onChange={(event) => setDraft(event.target.value)}
                    onBlur={field.onBlur}
                    onKeyDown={(event) => {
                      if (event.key === "Enter") {
                        // Enter adds the entry instead of submitting the form.
                        event.preventDefault();
                        add(draft);
                      }
                    }}
                    aria-describedby={[helpText ? helpId : null, error ? errorId : null]
                      .filter(Boolean)
                      .join(" ") || undefined}
                    aria-invalid={!!error}
                    className="block w-full rounded-lg px-3 py-2 text-sm border border-neutral-300 bg-white text-neutral-900 dark:border-neutral-600 dark:bg-neutral-800 dark:text-neutral-100 focus:outline-hidden focus:ring-2 focus:ring-primary-500"
                  />
                  <datalist id={listId}>
                    {remaining.map((suggestion) => (
                      <option key={suggestion} value={suggestion} />
                    ))}
                  </datalist>
                  <Button
                    type="button"
                    variant="outline"
                    disabled={full || !draft.trim()}
                    onClick={() => add(draft)}
                  >
                    Add {itemLabel}
                  </Button>
                </div>
                {remaining.length > 0 && !full && (
                  <div className="flex flex-wrap gap-2" aria-label={`Suggested ${label.toLowerCase()}`}>
                    {remaining.map((suggestion) => (
                      <button
                        key={suggestion}
                        type="button"
                        onClick={() => add(suggestion)}
                        className="rounded-full border border-neutral-300 dark:border-neutral-600 px-3 py-1 text-xs text-neutral-700 dark:text-neutral-300 hover:bg-neutral-100 dark:hover:bg-neutral-700"
                      >
                        + {suggestion}
                      </button>
                    ))}
                  </div>
                )}
              </>
            )}

            {helpText && !error && (
              <p id={helpId} className="text-xs text-neutral-500 dark:text-neutral-400">
                {helpText}
              </p>
            )}
            {error && (
              <p id={errorId} role="alert" className="text-sm text-error-600 dark:text-error-400">
                {error.message as string}
              </p>
            )}
          </div>
        );
      }}
    />
  );
};

export default TagInput;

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

import {
  Button,
  Chip,
  FieldError as FieldErrorText,
  FieldLabel,
  IconButton,
  Icons,
  TextField,
} from "@nizar-repo/ui";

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
          <div className="field">
            <FieldLabel htmlFor={inputId}>{label}</FieldLabel>

            {tags.length > 0 && (
              <ul aria-label={`Chosen ${label.toLowerCase()}`} className="flex flex-wrap gap-2">
                {tags.map((tag) => (
                  <li
                    key={tag}
                    className="chip chip-small cursor-default hover:bg-white dark:hover:bg-neutral-800"
                  >
                    {tag}
                    {!disabled && (
                      <IconButton
                        label={`Remove ${tag}`}
                        onClick={() => remove(tag)}
                        className="-my-1 -mr-2 p-0.5"
                      >
                        <Icons.Close size="xs" />
                      </IconButton>
                    )}
                  </li>
                ))}
              </ul>
            )}

            {!disabled && (
              <>
                <div className="flex gap-2">
                  <TextField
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
                    invalid={!!error}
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
                      <Chip
                        key={suggestion}
                        className="chip-small"
                        onClick={() => add(suggestion)}
                      >
                        + {suggestion}
                      </Chip>
                    ))}
                  </div>
                )}
              </>
            )}

            {helpText && !error && (
              <p id={helpId} className="field-help">
                {helpText}
              </p>
            )}
            {error && (
              <FieldErrorText id={`${id}`}>{error.message as string}</FieldErrorText>
            )}
          </div>
        );
      }}
    />
  );
};

export default TagInput;

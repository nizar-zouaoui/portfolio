import { useId } from "react";

import {
  Badge,
  Button,
  Icon,
  IconButton,
  TextField,
} from "@nizar-repo/ui";

/**
 * The design system's WorkingHours (`docs/design/components/WorkingHours.md`,
 * markup of `docs/design/previews/WorkingHours.html`), which lives in the
 * dashboard: the week (`dn-hours`) and the list of closed days
 * (`dn-hours-closed`). Only presentation: the page holds the values and
 * the checks.
 */

export type HoursRange = { startTime: string; endTime: string };

/** Which box of a range is marked invalid. */
export type InvalidBoxes = "start" | "end" | "both";

export type HoursDay = {
  /** The page's key of the day (its weekday number). */
  key: number;
  /** "Monday". */
  name: string;
  ranges: HoursRange[];
  /** The error of one range, shown under it. */
  error?: { index: number; message: string; invalid: InvalidBoxes };
};

type TimeKey = keyof HoursRange;

export type HoursWeekProps = {
  days: HoursDay[];
  /** No right to write: boxes disabled, no Remove, no "Add range". */
  readOnly?: boolean;
  onTimeChange?: (day: number, index: number, key: TimeKey, value: string) => void;
  onAdd?: (day: number) => void;
  onRemove?: (day: number, index: number) => void;
};

const noop = () => {};

const TimeBox = ({
  label,
  value,
  invalid,
  disabled,
  onChange,
}: {
  label: string;
  value: string;
  invalid: boolean;
  disabled: boolean;
  onChange: (value: string) => void;
}) => (
  <TextField
    className={`dn-hours__time${invalid ? " is-invalid" : ""}${disabled ? " is-disabled" : ""}`}
    icon="clock"
    type="text"
    inputMode="numeric"
    maxLength={5}
    value={value}
    aria-label={label}
    invalid={invalid}
    disabled={disabled || undefined}
    onChange={(event) => onChange(event.target.value)}
  />
);

const Day = ({
  day,
  readOnly,
  onTimeChange,
  onAdd,
  onRemove,
}: { day: HoursDay } & Required<Omit<HoursWeekProps, "days">>) => {
  const nameId = useId();
  const { key, name, ranges, error } = day;
  const invalid = (index: number, box: "start" | "end") =>
    error?.index === index && (error.invalid === "both" || error.invalid === box);
  return (
    <div className="dn-hours__day" role="group" aria-labelledby={nameId}>
      <h3 className="dn-hours__name" id={nameId}>
        {name}
      </h3>
      <div className="dn-hours__ranges">
        {ranges.length === 0 ? (
          <div className="dn-hours__closed">
            <Badge tone="neutral">Closed</Badge>
          </div>
        ) : (
          ranges.map((range, index) => (
            <RangeRow
              key={index}
              dayName={name}
              index={index}
              range={range}
              readOnly={readOnly}
              invalidStart={invalid(index, "start")}
              invalidEnd={invalid(index, "end")}
              error={error?.index === index ? error.message : undefined}
              onChange={(time, value) => onTimeChange(key, index, time, value)}
              onRemove={() => onRemove(key, index)}
            />
          ))
        )}
      </div>
      {!readOnly && (
        <Button
          type="button"
          variant="quiet"
          size="sm"
          icon="plus"
          className="dn-hours__add"
          aria-label={`Add a range on ${name}`}
          onClick={() => onAdd(key)}
        >
          Add range
        </Button>
      )}
    </div>
  );
};

const RangeRow = ({
  dayName,
  index,
  range,
  readOnly,
  invalidStart,
  invalidEnd,
  error,
  onChange,
  onRemove,
}: {
  dayName: string;
  index: number;
  range: HoursRange;
  readOnly: boolean;
  invalidStart: boolean;
  invalidEnd: boolean;
  error?: string;
  onChange: (time: TimeKey, value: string) => void;
  onRemove: () => void;
}) => (
  <>
    <div className="dn-hours__range">
      <TimeBox
        label={`${dayName}, range ${index + 1}, start`}
        value={range.startTime}
        invalid={invalidStart}
        disabled={readOnly}
        onChange={(value) => onChange("startTime", value)}
      />
      <span className="dn-hours__to">to</span>
      <TimeBox
        label={`${dayName}, range ${index + 1}, end`}
        value={range.endTime}
        invalid={invalidEnd}
        disabled={readOnly}
        onChange={(value) => onChange("endTime", value)}
      />
      {!readOnly && (
        <IconButton
          icon="trash"
          label={`Remove ${range.startTime} to ${range.endTime} on ${dayName}`}
          title="Remove"
          className="dn-hours__remove"
          onClick={onRemove}
        />
      )}
    </div>
    {error && (
      <p className="dn-field__error" role="alert">
        <Icon name="alert" />
        <span>{error}</span>
      </p>
    )}
  </>
);

/** The week: one row per day, Monday to Sunday, with its ranges or "Closed". */
export const HoursWeek = ({
  days,
  readOnly = false,
  onTimeChange = noop,
  onAdd = noop,
  onRemove = noop,
}: HoursWeekProps) => (
  <div className="dn-hours" role="group" aria-label="Weekly hours">
    {days.map((day) => (
      <Day
        key={day.key}
        day={day}
        readOnly={readOnly}
        onTimeChange={onTimeChange}
        onAdd={onAdd}
        onRemove={onRemove}
      />
    ))}
  </div>
);

export type ClosedPeriod = {
  id: string;
  /** "Thu 24 Dec 2026" or "Thu 31 Dec 2026 to Sat 2 Jan 2027". */
  period: string;
  reason?: string;
};

/** The closed periods, each with its Remove (none when read only). */
export const ClosedDaysList = ({
  periods,
  readOnly = false,
  removing = false,
  onRemove = noop,
}: {
  periods: ClosedPeriod[];
  readOnly?: boolean;
  /** A removal is running: the Remove buttons wait. */
  removing?: boolean;
  onRemove?: (period: ClosedPeriod) => void;
}) => (
  <ul className="dn-hours-closed" aria-label="Closed days">
    {periods.length === 0 ? (
      <li className="dn-hours-closed__empty">No closed days.</li>
    ) : (
      periods.map((entry) => (
        <li key={entry.id} className="dn-hours-closed__item">
          <span className="dn-hours-closed__icon" aria-hidden="true">
            <Icon name="calendar" />
          </span>
          <div className="dn-hours-closed__text">
            <p className="dn-hours-closed__period">{entry.period}</p>
            {entry.reason && (
              <p className="dn-hours-closed__reason">{entry.reason}</p>
            )}
          </div>
          {!readOnly && (
            <Button
              type="button"
              variant="destructive-quiet"
              size="sm"
              aria-label={`Remove the closed period ${entry.period}`}
              disabled={removing || undefined}
              onClick={() => onRemove(entry)}
            >
              Remove
            </Button>
          )}
        </li>
      ))
    )}
  </ul>
);

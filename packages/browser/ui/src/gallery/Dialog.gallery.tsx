import type { Gallery } from "./types";
import Button from "../components/Button";
import Dialog, { DialogItem, DialogMeta, DialogTerms } from "../components/Dialog";
import { FormInline, FormRow } from "../components/FormLayout";
import { Field, Fields } from "../components/forms/Field/parts";
import SearchInput from "../components/forms/SearchInput";
import { SelectField } from "../components/forms/Select/SelectField";
import { TextareaField } from "../components/forms/Textarea/TextareaField";

const noop = () => {};

const newAppointment = (id: string, loading = false) => (
  <Dialog
    inline
    title="New appointment"
    onClose={noop}
    footer={
      <>
        <Button type="button" variant="secondary">Cancel</Button>
        <Button type="button" loading={loading} loadingLabel="Saving...">
          Save appointment
        </Button>
      </>
    }
  >
    <DialogMeta icon="calendar">Thu 17 Dec 2026 at 10:30</DialogMeta>
    <Fields>
      <Field id={`${id}-q`} label="Search the practice's patients by name">
        <FormInline>
          <SearchInput id={`${id}-q`} labelledByField className="is-focus" value="Ben" onValueChange={noop} />
          <Button type="button" variant="secondary">Search</Button>
        </FormInline>
      </Field>
      <Field id={`${id}-a`} label="Medical act" required>
        <SelectField id={`${id}-a`} aria-required="true" defaultValue="Check-up and cleaning">
          <option>Check-up and cleaning</option>
          <option>Filling</option>
          <option>Root canal treatment</option>
        </SelectField>
      </Field>
      <FormRow>
        <Field id={`${id}-d`} label="Duration">
          <SelectField id={`${id}-d`} defaultValue="30 minutes">
            <option>15 minutes</option>
            <option>30 minutes</option>
            <option>45 minutes</option>
            <option>1 hour</option>
          </SelectField>
        </Field>
        <Field id={`${id}-p`} label="Payment">
          <SelectField id={`${id}-p`} defaultValue="Pending">
            <option>Pending</option>
            <option>Paid</option>
            <option>Free</option>
          </SelectField>
        </Field>
      </FormRow>
      <Field id={`${id}-n`} label="Note for the practice" optional>
        <TextareaField id={`${id}-n`} rows={3} placeholder="Anything the practice should know" />
      </Field>
    </Fields>
  </Dialog>
);

const appointment = (focusClose = false) => (
  <Dialog
    inline
    title="Appointment"
    onClose={noop}
    closeClassName={focusClose ? "is-focus" : undefined}
    footer={
      <>
        <Button type="button" variant="destructive-quiet" className="dn-dialog__aside">Delete</Button>
        <Button type="button" variant="secondary">Close</Button>
        <Button type="button">Edit</Button>
      </>
    }
  >
    <DialogTerms>
      <DialogItem term="Patient">Karim Mansour</DialogItem>
      <DialogItem term="Time" wide>Mon 14 Dec 2026, 10:00 to 11:30</DialogItem>
      <DialogItem term="Reason">Root canal treatment, tooth 46</DialogItem>
      <DialogItem term="Status">Booked</DialogItem>
      <DialogItem term="Price">250 DT, pending</DialogItem>
      <DialogItem term="Note" wide>Second session of the root canal.</DialogItem>
    </DialogTerms>
  </Dialog>
);

/** The search shows its clear button once it holds text; the previews draw "Ben" without one. */
const CLEAR_BUTTON = "div.dn-dialog[0] > div.dn-dialog__body[0] > div.dn-fields[0] > div.dn-field[0] > div.dn-form__inline[0] > div.dn-search[0] > button.dn-search__clear[0]";
const clearButton = (index: number) => ({
  index,
  reason: "the search shows its Clear search button once it holds text; the preview draws the value without it",
  allow: [`div.dn-dialog-scrim > ${CLEAR_BUTTON}`],
});

export const gallery: Gallery = {
  root: "dn-dialog-scrim",
  items: [
    newAppointment("dl1"),
    appointment(true),
    newAppointment("dl3", true),
    appointment(),
    // Dark theme
    newAppointment("dd1"),
    appointment(),
  ],
  exceptions: [clearButton(0), clearButton(2), clearButton(4)],
};

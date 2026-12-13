import type { Gallery } from "./types";
import { ConfirmDialog } from "../components/ConfirmDialog";

const noop = () => {};

const ARCHIVE_MESSAGE =
  'Leila Trabelsi leaves the patient list. Her medical history and appointments are kept. You can restore them later under "Show archived".';
const CANCEL_MESSAGE =
  "Your appointment on Tue 15 Dec 2026 at 14:00 will be cancelled and the time becomes free for other patients.";
const APPROVE_MESSAGE = "Cabinet Sourire de Carthage will be able to open the dashboard and manage its practice.";

const archive = (
  <ConfirmDialog
    inline
    destructive
    title="Archive this patient?"
    message={ARCHIVE_MESSAGE}
    confirmLabel="Archive"
    cancelClassName="is-focus"
    onConfirm={noop}
    onCancel={noop}
  />
);

const cancelAppointment = (
  <ConfirmDialog
    inline
    destructive
    title="Cancel this appointment?"
    message={CANCEL_MESSAGE}
    confirmLabel="Cancel appointment"
    cancelLabel="Keep it"
    cancelClassName="is-focus"
    onConfirm={noop}
    onCancel={noop}
  />
);

const approve = (
  <ConfirmDialog
    inline
    title="Approve this application?"
    message={APPROVE_MESSAGE}
    confirmLabel="Approve"
    confirmClassName="is-focus"
    onConfirm={noop}
    onCancel={noop}
  />
);

export const gallery: Gallery = {
  root: "dn-dialog-scrim",
  items: [
    archive,
    cancelAppointment,
    <ConfirmDialog
      inline
      destructive
      title="Suspend this practice?"
      message={'Suspend practice "Cabinet Dentaire Mejri"?'}
      confirmLabel="Suspend"
      cancelClassName="is-focus"
      onConfirm={noop}
      onCancel={noop}
    />,
    approve,
    <ConfirmDialog
      inline
      destructive
      title="Archive this patient?"
      message={ARCHIVE_MESSAGE}
      confirmLabel="Archive"
      loading
      loadingLabel="Archiving..."
      onConfirm={noop}
      onCancel={noop}
    />,
    // Phone
    cancelAppointment,
    // Dark theme
    archive,
    approve,
  ],
};

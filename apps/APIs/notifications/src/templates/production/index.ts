/**
 * The production templates, registered once when this module is first
 * imported (src/app.ts does it, so the queue route and the worker know
 * them). Each template keeps its texts in its own file, per language.
 */
import { accountLinked } from "./accountLinked";
import { appointmentReminder } from "./appointmentReminder";
import { bookingCancelled } from "./bookingCancelled";
import { bookingCancelledByPatient } from "./bookingCancelledByPatient";
import { bookingConfirmed } from "./bookingConfirmed";
import { bookingMoved } from "./bookingMoved";
import { bookingReceived } from "./bookingReceived";
import { doctorApplicationApproved } from "./doctorApplicationApproved";
import { doctorApplicationRefused } from "./doctorApplicationRefused";
import { emailChangeConfirmation } from "./emailChangeConfirmation";
import { emailChangeRequested } from "./emailChangeRequested";
import { emailConfirmation } from "./emailConfirmation";
import { passwordChanged } from "./passwordChanged";
import { passwordReset } from "./passwordReset";
import { EmailTemplate, findTemplate, registerTemplate, TemplateData } from "../registry";

export {
  accountLinked,
  appointmentReminder,
  bookingCancelled,
  bookingCancelledByPatient,
  bookingConfirmed,
  bookingMoved,
  bookingReceived,
  doctorApplicationApproved,
  doctorApplicationRefused,
  emailChangeConfirmation,
  emailChangeRequested,
  emailConfirmation,
  passwordChanged,
  passwordReset,
};

export const PRODUCTION_TEMPLATES = [
  emailConfirmation,
  emailChangeConfirmation,
  emailChangeRequested,
  passwordReset,
  passwordChanged,
  // Booking emails (email step 4), queued by the medical-histories API.
  bookingConfirmed,
  bookingReceived,
  bookingCancelled,
  bookingCancelledByPatient,
  bookingMoved,
  appointmentReminder,
  // Account notices (email step 5), queued by the practices and medical-histories APIs.
  doctorApplicationApproved,
  doctorApplicationRefused,
  accountLinked,
] as unknown as EmailTemplate<TemplateData>[];

for (const template of PRODUCTION_TEMPLATES)
  if (!findTemplate(template.name)) registerTemplate(template);

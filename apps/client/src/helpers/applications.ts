/**
 * Doctor applications as the client sees them. The practices API owns them
 * (packages/node/api-types/practices-types); this app does not depend on
 * that package, so the shapes it uses are restated here, with the same
 * limits the API validates.
 */

export type ApplicationStatus = "PENDING" | "APPROVED" | "REJECTED";

/** What the applicant writes; in the form every value is text, "" for none. */
export type ApplicationInput = {
  practiceName: string;
  address: {
    street: string;
    postalCode: string;
    city: string;
    country: string;
  };
  phoneNumber: string;
  licenceNumber: string;
};

/** The body POST /applications receives: trimmed, without empty optional parts. */
export type ApplicationBody = {
  practiceName: string;
  address: { street?: string; postalCode?: string; city: string; country?: string };
  phoneNumber: string;
  licenceNumber: string;
};

/** An application as the practices API answers it. */
export type DoctorApplication = ApplicationBody & {
  _id: string;
  userId: string;
  applicantEmail: string;
  status: ApplicationStatus;
  rejectionReason?: string;
  practiceId?: string;
  roleGranted: boolean;
  decidedAt?: string;
  createdAt: string;
};

/** What GET /api/application answers to a signed-in account. */
export type MyApplications = {
  /** Newest first. */
  applications: DoctorApplication[];
  /** Whether the session's token opens the dashboard's clinic pages. */
  hasDashboardAccess: boolean;
};

/** The API's limits (validators/doctorApplications in the practices API). */
export const APPLICATION_LIMITS = {
  practiceName: 100,
  addressPart: 200,
  licenceNumber: 100,
} as const;

/** Digits, spaces and + ( ) - . with 3 to 30 characters, as the practices API checks. */
export const PHONE_NUMBER_PATTERN = /^[0-9+().\-\s]{3,30}$/;

export const emptyApplication = (): ApplicationInput => ({
  practiceName: "",
  address: { street: "", postalCode: "", city: "", country: "" },
  phoneNumber: "",
  licenceNumber: "",
});

/** The form's values for an application already sent (to send it again). */
export const toApplicationInput = (
  application?: Partial<ApplicationBody> | null
): ApplicationInput => ({
  practiceName: application?.practiceName ?? "",
  address: {
    street: application?.address?.street ?? "",
    postalCode: application?.address?.postalCode ?? "",
    city: application?.address?.city ?? "",
    country: application?.address?.country ?? "",
  },
  phoneNumber: application?.phoneNumber ?? "",
  licenceNumber: application?.licenceNumber ?? "",
});

/** The body to send: every value trimmed, empty optional address parts left out. */
export const toApplicationBody = (values: ApplicationInput): ApplicationBody => {
  const optional = (value: string | undefined) => value?.trim() || undefined;
  const street = optional(values.address?.street);
  const postalCode = optional(values.address?.postalCode);
  const country = optional(values.address?.country);
  return {
    practiceName: values.practiceName.trim(),
    address: {
      city: (values.address?.city ?? "").trim(),
      ...(street && { street }),
      ...(postalCode && { postalCode }),
      ...(country && { country }),
    },
    phoneNumber: values.phoneNumber.trim(),
    licenceNumber: values.licenceNumber.trim(),
  };
};

/** A field of the application form, by its name in the form. */
export type ApplicationFieldName =
  | "practiceName"
  | "address.street"
  | "address.postalCode"
  | "address.city"
  | "address.country"
  | "phoneNumber"
  | "licenceNumber";

const FIELD_SENTENCES: Record<ApplicationFieldName, string> = {
  practiceName: `Practice name must not exceed ${APPLICATION_LIMITS.practiceName} characters`,
  "address.street": `Street must not exceed ${APPLICATION_LIMITS.addressPart} characters`,
  "address.postalCode": `Postal code must not exceed ${APPLICATION_LIMITS.addressPart} characters`,
  "address.city": `City must not exceed ${APPLICATION_LIMITS.addressPart} characters`,
  "address.country": `Country must not exceed ${APPLICATION_LIMITS.addressPart} characters`,
  phoneNumber: "Enter a phone number: 3 to 30 digits, spaces and + ( ) - .",
  licenceNumber: `Licence number must not exceed ${APPLICATION_LIMITS.licenceNumber} characters`,
};

/**
 * The form's field and its own sentence for a path the practices API named
 * in a 422 ("practiceName", "address.city", or "city"), or null for a path
 * the form does not hold. The form's own checks passed, so what is left is
 * a length or the phone's format.
 */
export const applicationFieldError = (path: string): { name: ApplicationFieldName; message: string } | null => {
  const name = (path in FIELD_SENTENCES ? path : `address.${path}`) as ApplicationFieldName;
  return name in FIELD_SENTENCES ? { name, message: FIELD_SENTENCES[name] } : null;
};

import { pick } from "@nizar-repo/custom-router/pick";
import {
  DOCTOR_APPLICATION_STATUS,
  DoctorApplicationCreateBody,
  DoctorApplicationsQuery,
  LeanDoctorApplicationDocument,
} from "@nizar-repo/practices-types";
import createHttpError from "http-errors";
import DoctorApplications from "models/doctorApplications";
import Practices from "models/practices";
import { isValidObjectId } from "mongoose";
import { grantDoctorMembership } from "services/authApi";
import { ADDRESS_FIELDS, createPractice } from "services/practices";

import logger from "helpers/logger";

import { queueDecisionEmail } from "./emails";

const { PENDING, APPROVED, REJECTED } = DOCTOR_APPLICATION_STATUS;

/** The fields an applicant writes; everything else comes from the token or the decision. */
export const APPLICATION_FIELDS = [
  "practiceName",
  "address",
  "phoneNumber",
  "licenceNumber",
] as const;

export const ALREADY_PENDING_MESSAGE = "You already have a pending application";
export const ALREADY_IN_PRACTICE_MESSAGE = "Your account already belongs to a practice";
export const ALREADY_APPROVED_MESSAGE = "Your application has already been approved";
export const NOT_AN_ACCOUNT_MESSAGE = "Only an account can apply";
export const REJECTED_CANNOT_BE_APPROVED_MESSAGE =
  "A rejected application cannot be approved";
export const ONLY_PENDING_CAN_BE_REJECTED_MESSAGE =
  "Only a pending application can be rejected";
export const ROLE_NOT_GRANTED_MESSAGE =
  "The application is approved, but the role could not be granted; retry";
export const PRACTICE_NOT_CREATED_MESSAGE =
  "The application is approved, but its practice could not be created; retry";

const notFound = () => createHttpError(404, "Application not found");

type DuplicateKeyError = { code?: number; keyPattern?: Record<string, unknown> };
const isDuplicateKey = (error: unknown, field: string) =>
  (error as DuplicateKeyError)?.code === 11000 &&
  !!(error as DuplicateKeyError).keyPattern?.[field];

/** Who applies: all from the verified token. */
export type Applicant = { userId: string; email: string; practiceId?: string };

/** Service tokens have the subject `service:<name>`, never an account id. */
const isServiceSubject = (userId: string) => userId.startsWith("service:");

/**
 * The address parts the applicant sent, without empty or non-text parts. The
 * city is required by the route's validator and by the schema, not here, so
 * the result may lack it.
 */
const cleanAddress = (
  address: DoctorApplicationCreateBody["address"] | undefined
): Partial<DoctorApplicationCreateBody["address"]> => {
  const cleaned: Partial<DoctorApplicationCreateBody["address"]> = {};
  for (const part of ADDRESS_FIELDS) {
    const value: unknown = address?.[part];
    if (typeof value === "string" && value !== "") cleaned[part] = value;
  }
  return cleaned;
};

/**
 * Creates a PENDING application for the caller. Refused (409) when the
 * caller's token already has a practice, when the caller already has an
 * APPROVED application, or when it already has a PENDING one (the partial
 * unique index decides, so two concurrent submits make exactly one).
 */
export const createApplication = async (
  applicant: Applicant,
  body: DoctorApplicationCreateBody
) => {
  if (isServiceSubject(applicant.userId))
    throw createHttpError(403, NOT_AN_ACCOUNT_MESSAGE);
  if (applicant.practiceId) throw createHttpError(409, ALREADY_IN_PRACTICE_MESSAGE);
  if (await DoctorApplications.exists({ userId: applicant.userId, status: APPROVED }))
    throw createHttpError(409, ALREADY_APPROVED_MESSAGE);

  const fields = pick(body, APPLICATION_FIELDS);
  try {
    const application = await DoctorApplications.create({
      practiceName: fields.practiceName,
      address: cleanAddress(fields.address),
      phoneNumber: fields.phoneNumber,
      licenceNumber: fields.licenceNumber,
      userId: applicant.userId,
      applicantEmail: applicant.email,
      status: PENDING,
      roleGranted: false,
    });
    return application.toObject();
  } catch (error) {
    if (isDuplicateKey(error, "userId"))
      throw createHttpError(409, ALREADY_PENDING_MESSAGE);
    throw error;
  }
};

/** The caller's applications, newest first. Only ever the caller's. */
export const getMyApplications = async (userId: string) => {
  if (isServiceSubject(userId)) return [];
  return DoctorApplications.find({ userId })
    .sort({ createdAt: -1, _id: -1 })
    .lean();
};

export const getApplications = async (query: DoctorApplicationsQuery) =>
  DoctorApplications.findPaginated(query);

export const getApplicationById = async (id: string) => {
  if (!isValidObjectId(id)) throw notFound();
  const application = await DoctorApplications.findById(id).lean();
  if (!application) throw notFound();
  return application;
};

/** Rejects a PENDING application with a reason; any other status is a 409. */
export const rejectApplication = async (
  id: string,
  reason: string,
  adminId: string
) => {
  const rejected = await DoctorApplications.findOneAndUpdate(
    { _id: id, status: PENDING },
    {
      $set: {
        status: REJECTED,
        rejectionReason: reason,
        decidedBy: adminId,
        decidedAt: new Date(),
      },
    },
    { returnDocument: "after", runValidators: true }
  ).lean();
  if (rejected) {
    // The refusal is true now; the email is queued in the background and
    // only by the call whose conditional update made it (a repeat or a
    // racing refusal matched nothing and queues nothing).
    void queueDecisionEmail(rejected, "refused");
    return rejected;
  }
  if (!(await DoctorApplications.exists({ _id: id }))) throw notFound();
  throw createHttpError(409, ONLY_PENDING_CAN_BE_REJECTED_MESSAGE);
};

/**
 * The practice approval creates for an application has the application's own
 * id. That makes creating it idempotent without a transaction (the database
 * is a standalone MongoDB): a second or concurrent attempt hits the unique
 * `_id` index and simply finds the practice there.
 */
export const practiceIdFor = (application: Pick<LeanDoctorApplicationDocument, "_id">) =>
  application._id.toString();

/** Creates the application's practice unless it exists; never a second one. */
const ensurePractice = async (
  application: LeanDoctorApplicationDocument,
  practiceId: string
) => {
  if (await Practices.exists({ _id: practiceId })) return;
  try {
    await createPractice(
      {
        name: application.practiceName,
        address: { ...application.address },
        phoneNumber: application.phoneNumber,
      },
      { _id: practiceId }
    );
  } catch (error) {
    // Created meanwhile by a concurrent approval: that is the practice.
    if (isDuplicateKey(error, "_id")) return;
    logger.error(error);
    throw createHttpError(503, PRACTICE_NOT_CREATED_MESSAGE);
  }
};

/**
 * Approves an application. Safe to repeat and to run concurrently:
 *
 * 1. PENDING is claimed with one conditional update (status PENDING ->
 *    APPROVED, practiceId = the application's id, decidedBy, decidedAt,
 *    roleGranted false). Only one caller's claim matches; a caller whose
 *    claim does not match re-reads the application and goes on from there
 *    (APPROVED: carry on; REJECTED meanwhile: 409).
 * 2. The practice is created with that fixed id unless it exists (see
 *    `practiceIdFor`), so there is never a second practice.
 * 3. The auth API makes the applicant a DOCTOR of it (idempotent there).
 * 4. roleGranted is set to true.
 *
 * A REJECTED application is a 409. A fully approved one (roleGranted) is
 * answered as it is, with nothing done again. When step 2 or 3 fails, the
 * application stays APPROVED with roleGranted false and the answer is 503 or
 * 502; approving again redoes only what is missing.
 */
export const approveApplication = async (id: string, adminId: string) => {
  let application = await getApplicationById(id);
  if (application.status === REJECTED)
    throw createHttpError(409, REJECTED_CANNOT_BE_APPROVED_MESSAGE);
  if (application.status === APPROVED && application.roleGranted) return application;

  if (application.status === PENDING) {
    const claimed = await DoctorApplications.findOneAndUpdate(
      { _id: id, status: PENDING },
      {
        $set: {
          status: APPROVED,
          practiceId: practiceIdFor(application),
          decidedBy: adminId,
          decidedAt: new Date(),
          roleGranted: false,
        },
      },
      { returnDocument: "after", runValidators: true }
    ).lean();
    application = claimed ?? (await getApplicationById(id));
    if (application.status === REJECTED)
      throw createHttpError(409, REJECTED_CANNOT_BE_APPROVED_MESSAGE);
  }

  const practiceId = application.practiceId ?? practiceIdFor(application);
  await ensurePractice(application, practiceId);

  try {
    await grantDoctorMembership(application.userId, practiceId);
  } catch (error) {
    logger.error(error);
    throw createHttpError(502, ROLE_NOT_GRANTED_MESSAGE);
  }

  // Only the call that turns roleGranted on queues the email: the approval
  // is complete (the dashboard works) at exactly this write, a repeat of a
  // finished approval returned above, and a racing call matches nothing here.
  const granted = await DoctorApplications.findOneAndUpdate(
    { _id: id, status: APPROVED, roleGranted: false },
    { $set: { roleGranted: true, practiceId } },
    { returnDocument: "after" }
  ).lean();
  if (granted) {
    void queueDecisionEmail(granted, "approved");
    return granted;
  }
  return getApplicationById(id);
};

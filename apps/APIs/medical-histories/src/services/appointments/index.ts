import { pick } from "@nizar-repo/custom-router/pick";
import {
  AppointmentCreateBody,
  AppointmentRouteTypes,
  AppointmentUpdateBody,
  IAppointment,
} from "@nizar-repo/medical-histories-types";
import {
  APPOINTMENT_SOURCE,
  APPOINTMENT_STATUS,
  DEFAULT_APPOINTMENT_MINUTES,
} from "@nizar-repo/medical-histories-types/enums";
import createHttpError from "http-errors";
import Acts from "models/acts";
import Appointments from "models/appointments";
import MedicalHistories from "models/medical-histories";
import { ENDS_AT_AFTER_STARTS_AT } from "validators/appointments";

/**
 * The fields a request may write on an appointment. `medicalHistoryId` comes
 * from the path and `source` is always PRACTICE on these routes.
 */
export const WRITABLE_APPOINTMENT_FIELDS = [
  "startsAt",
  "endsAt",
  "status",
  "notes",
  "acts",
  "confirmedPrice",
  "paymentStatus",
] as const;

const MINUTE = 60 * 1000;

/*
 * Every function takes the caller's practice (from the verified token). An
 * appointment, a medical history or an act of another practice is answered
 * exactly like a missing one.
 */

/** Each act as stored: its id and, when given, the teeth. */
const cleanActs = (acts: IAppointment["acts"]) =>
  acts.map(({ id, teeth }) => ({ id, ...(teeth !== undefined && { teeth }) }));

/** 422 naming each `acts[n].id` that is not an act of the practice. */
const assertActsExist = async (
  practiceId: string,
  acts: IAppointment["acts"]
) => {
  const ids = [...new Set(acts.map((act) => act.id))];
  const found = new Set(
    (await Acts.find({ _id: { $in: ids }, practiceId }, { _id: 1 }).lean()).map(
      (act) => act._id.toString()
    )
  );
  const fields = acts.flatMap((act, index) =>
    found.has(act.id)
      ? []
      : [
          {
            type: "field" as const,
            location: "body" as const,
            path: `acts[${index}].id`,
            value: act.id,
            msg: "Act not found",
          },
        ]
  );
  if (fields.length) throw createHttpError(422, { fields });
};

/** 422 naming `endsAt`, in the validators' format. */
const endsAtNotAfterStart = (endsAt: unknown) =>
  createHttpError(422, {
    fields: [
      {
        type: "field" as const,
        location: "body" as const,
        path: "endsAt",
        value: endsAt,
        msg: ENDS_AT_AFTER_STARTS_AT,
      },
    ],
  });

type Writable = Partial<Pick<IAppointment, (typeof WRITABLE_APPOINTMENT_FIELDS)[number]>>;

const toWritable = (data: AppointmentUpdateBody): Writable => {
  const writable: Writable = pick(
    data as Partial<IAppointment>,
    WRITABLE_APPOINTMENT_FIELDS
  );
  if (writable.acts) writable.acts = cleanActs(writable.acts);
  if (writable.startsAt) writable.startsAt = new Date(writable.startsAt);
  if (writable.endsAt) writable.endsAt = new Date(writable.endsAt);
  return writable;
};

export const getAppointmentDataById = async (
  practiceId: string,
  id: string
): Promise<AppointmentRouteTypes["/appointments/:id"]["GET"]["response"]> => {
  const appointmentData = await Appointments.findOne({
    _id: id,
    practiceId,
  }).lean();

  if (!appointmentData) {
    throw createHttpError(404, "Appointment not found");
  }

  return appointmentData;
};

/**
 * Creates a PRACTICE appointment in a medical history of the practice (404
 * otherwise), with acts of the practice only (422 otherwise), with
 * `doctorId` (the caller's account id; never from the body). `endsAt`
 * defaults to `startsAt` + 30 minutes; `status` to BOOKED for a start in the
 * future, COMPLETED otherwise.
 */
export const addAppointmentData = async (
  practiceId: string,
  medicalHistoryId: string,
  data: AppointmentCreateBody,
  { doctorId }: { doctorId: string }
) => {
  if (!(await MedicalHistories.exists({ _id: medicalHistoryId, practiceId })))
    throw createHttpError(404, "MedicalHistory not found");
  await assertActsExist(practiceId, data.acts);

  const writable = toWritable(data);
  const startsAt = writable.startsAt!;
  const endsAt =
    writable.endsAt ??
    new Date(startsAt.getTime() + DEFAULT_APPOINTMENT_MINUTES * MINUTE);
  const status =
    writable.status ??
    (startsAt.getTime() > Date.now()
      ? APPOINTMENT_STATUS.BOOKED
      : APPOINTMENT_STATUS.COMPLETED);

  await Appointments.create({
    ...writable,
    startsAt,
    endsAt,
    status,
    medicalHistoryId,
    practiceId,
    doctorId,
    source: APPOINTMENT_SOURCE.PRACTICE,
  });

  return "OK";
};

/**
 * Changes the fields sent. A new `startsAt` without `endsAt` keeps the
 * appointment's duration; an `endsAt` alone must be after the stored start.
 */
export const updateAppointmentData = async (
  practiceId: string,
  id: string,
  data: AppointmentUpdateBody
) => {
  const update = toWritable(data);
  if (update.acts) await assertActsExist(practiceId, update.acts);

  if (update.startsAt || update.endsAt) {
    const stored = await Appointments.findOne(
      { _id: id, practiceId },
      { startsAt: 1, endsAt: 1 }
    ).lean();
    if (!stored) throw createHttpError(404, "Appointment not found");
    if (update.startsAt && !update.endsAt) {
      const duration =
        new Date(stored.endsAt).getTime() - new Date(stored.startsAt).getTime();
      update.endsAt = new Date(update.startsAt.getTime() + duration);
    }
    const startsAt = update.startsAt ?? new Date(stored.startsAt);
    if (update.endsAt!.getTime() <= startsAt.getTime())
      throw endsAtNotAfterStart(data.endsAt);
  }

  const appointmentData = await Appointments.findOneAndUpdate(
    { _id: id, practiceId },
    { $set: update },
    { runValidators: true }
  );
  if (!appointmentData) {
    throw createHttpError(404, "Appointment not found");
  }
};

export const deleteAppointmentData = async (
  practiceId: string,
  id: string
) => {
  const appointmentData = await Appointments.findOneAndDelete({
    _id: id,
    practiceId,
  });
  if (!appointmentData) {
    throw createHttpError(404, "Appointment not found");
  }
};

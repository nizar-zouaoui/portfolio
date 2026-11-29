import { pick } from "@nizar-repo/custom-router/pick";
import {
  AppointmentRouteTypes,
  IAppointment,
} from "@nizar-repo/medical-histories-types";
import createHttpError from "http-errors";
import Acts from "models/acts";
import Appointments from "models/appointments";
import MedicalHistories from "models/medical-histories";

/** The fields a request may write on an appointment. */
export const WRITABLE_APPOINTMENT_FIELDS = [
  "date",
  "notes",
  "acts",
  "confirmedPrice",
  "paymentStatus",
] as const;

/** Each act as stored: its id and, when given, the teeth. */
const cleanActs = (acts: IAppointment["acts"]) =>
  acts.map(({ id, teeth }) => ({ id, ...(teeth !== undefined && { teeth }) }));

/** 422 naming each `acts[n].id` that is not an existing act. */
const assertActsExist = async (acts: IAppointment["acts"]) => {
  const ids = [...new Set(acts.map((act) => act.id))];
  const found = new Set(
    (await Acts.find({ _id: { $in: ids } }, { _id: 1 }).lean()).map((act) =>
      act._id.toString()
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

const toWritable = (data: Partial<IAppointment>) => {
  const writable = pick(data, WRITABLE_APPOINTMENT_FIELDS);
  if (writable.acts) writable.acts = cleanActs(writable.acts);
  return writable;
};

export const getAppointmentDataById = async (
  id: string
): Promise<AppointmentRouteTypes["/appointments/:id"]["GET"]["response"]> => {
  const appointmentData = await Appointments.findById(id).lean();

  if (!appointmentData) {
    throw createHttpError(404, "Appointment not found");
  }

  return appointmentData;
};

export const addAppointmentData = async (
  medicalHistoryId: string,
  data: IAppointment
) => {
  if (!(await MedicalHistories.exists({ _id: medicalHistoryId })))
    throw createHttpError(404, "MedicalHistory not found");
  await assertActsExist(data.acts);

  const appointmentData = await Appointments.create(toWritable(data));

  await MedicalHistories.updateOne(
    { _id: medicalHistoryId },
    { $push: { appointmentIds: appointmentData._id.toString() } }
  );

  return "OK";
};

export const updateAppointmentData = async (
  id: string,
  data: Partial<IAppointment>
) => {
  const update = toWritable(data);
  if (update.acts) await assertActsExist(update.acts);

  const appointmentData = await Appointments.findOneAndUpdate(
    { _id: id },
    { $set: update },
    { runValidators: true }
  );
  if (!appointmentData) {
    throw createHttpError(404, "Appointment not found");
  }
};

export const deleteAppointmentData = async (id: string) => {
  const appointmentData = await Appointments.findOneAndDelete({
    _id: id,
  });
  if (!appointmentData) {
    throw createHttpError(404, "Appointment not found");
  }
  await MedicalHistories.updateOne(
    { appointmentIds: id },
    { $pull: { appointmentIds: id } }
  );
};

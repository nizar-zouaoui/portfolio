import { RouteObject } from "react-router";

import { PaginationQuery } from "@nizar-repo/shared-types/PaginationTypes";
import Api from "sdks";

import { SectionIcon } from "components/Layout/sectionIcons";

import AddAppointment from "./AddAppointment";
import AppointmentsList from "./AppointmentsList";
import EditAppointment from "./EditAppointment";

const fetchPatient = async (id: string) =>
  Api.patientsSDK.getPatientDataById({
    params: { id },
  });

const fetchMedicalHistory = async (id: string, query: PaginationQuery) =>
  Api.medicalHistoriesSDK.getMedicalHistoryDataById({
    params: { id },
    query,
  });

// Every act has to be selectable, not just the first page (10) of them: 100 is
// the largest page the API allows.
export const ACTS_PICKER_QUERY = { limit: 100 };

const routes: RouteObject[] = [
  {
    index: true,
    element: <AppointmentsList />,
    loader: async ({ params, request }) => {
      const { id } = params;
      if (!id) throw new Error("Id is required for this route");
      const url = new URL(request.url);
      const query = Object.fromEntries(url.searchParams.entries());
      const patient = await fetchPatient(id);
      const medicalHistory = await fetchMedicalHistory(
        patient.medicalHistoryId,
        query,
      );
      return {
        medicalHistory,
        patient,
      };
    },
  },
  {
    path: ":medicalHistoryId/appointments/add",
    element: <AddAppointment />,
    loader: async ({ params }) => {
      const { medicalHistoryId } = params;
      if (!medicalHistoryId) throw new Error("Id is required for this route");
      const acts = await Api.medicalHistoriesSDK.getActsPaginated({
        query: ACTS_PICKER_QUERY,
      });
      return {
        acts,
      };
    },
  },
  {
    path: ":medicalHistoryId/appointments/edit/:appointmentId",
    element: <EditAppointment />,
    loader: async ({ params }) => {
      const { medicalHistoryId, appointmentId } = params;
      if (!medicalHistoryId || !appointmentId)
        throw new Error("Id is required for this route");
      const appointment = await Api.medicalHistoriesSDK.getAppointmentDataById({
        params: {
          id: appointmentId,
        },
      });
      const acts = await Api.medicalHistoriesSDK.getActsPaginated({
        query: ACTS_PICKER_QUERY,
      });
      return {
        acts,
        appointment,
      };
    },
  },
];
export default routes;

export const appointmentsLinks = [
  {
    main: false,
    pageName: "Appointments",
    path: "/patients/:id/medical-histories",
    icon: <SectionIcon.appointments />,
  },
  {
    main: false,
    pageName: "Create New Appointment",
    path: "/patients/:id/medical-histories/add",
    icon: <SectionIcon.appointments />,
  },

  {
    main: false,
    pageName: "Edit Appointment",
    path: "/patients/:id/medical-histories/edit/:appointmentId",
    icon: <SectionIcon.appointments />,
  },
] as const;

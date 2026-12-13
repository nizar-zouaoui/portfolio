import { RouteObject } from "react-router";

import { PaginationQuery } from "@nizar-repo/shared-types/PaginationTypes";
import Api from "sdks";

import { SectionIcon } from "components/Layout/sectionIcons";

import AddAppointment from "./AddAppointment";
import AppointmentsList from "./AppointmentsList";
import EditAppointment from "./EditAppointment";
import PatientRouteError from "../PatientRouteError";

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
    errorElement: <PatientRouteError title="The appointments could not be loaded" />,
  },
  {
    path: ":medicalHistoryId/appointments/add",
    element: <AddAppointment />,
    loader: async ({ params }) => {
      const { id, medicalHistoryId } = params;
      if (!id || !medicalHistoryId) throw new Error("Id is required for this route");
      // The patient names the form and the breadcrumb.
      const [patient, acts] = await Promise.all([
        fetchPatient(id),
        Api.medicalHistoriesSDK.getActsPaginated({
          query: ACTS_PICKER_QUERY,
        }),
      ]);
      return {
        acts,
        patient,
      };
    },
    errorElement: <PatientRouteError title="The appointment could not be loaded" />,
  },
  {
    path: ":medicalHistoryId/appointments/edit/:appointmentId",
    element: <EditAppointment />,
    loader: async ({ params }) => {
      const { id, medicalHistoryId, appointmentId } = params;
      if (!id || !medicalHistoryId || !appointmentId)
        throw new Error("Id is required for this route");
      const [patient, appointment, acts] = await Promise.all([
        fetchPatient(id),
        Api.medicalHistoriesSDK.getAppointmentDataById({
          params: {
            id: appointmentId,
          },
        }),
        Api.medicalHistoriesSDK.getActsPaginated({
          query: ACTS_PICKER_QUERY,
        }),
      ]);
      return {
        acts,
        appointment,
        patient,
      };
    },
    // A 404 here may be the appointment's as well as the patient's.
    errorElement: (
      <PatientRouteError title="The appointment could not be loaded" patientNotFound={false} />
    ),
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
    pageName: "New appointment",
    path: "/patients/:id/medical-histories/add",
    icon: <SectionIcon.appointments />,
  },

  {
    main: false,
    pageName: "Edit appointment",
    path: "/patients/:id/medical-histories/edit/:appointmentId",
    icon: <SectionIcon.appointments />,
  },
] as const;

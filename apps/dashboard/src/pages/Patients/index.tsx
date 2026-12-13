import { RouteObject } from "react-router";

import Api from "sdks";

import { SectionIcon } from "components/Layout/sectionIcons";

import AddPatient from "./AddPatient";
import EditPatient from "./EditPatient";
import medicalHistoryRoutes, { appointmentsLinks } from "./MedicalHistories";
import PatientRouteError from "./PatientRouteError";
import PatientsList from "./PatientsList";

const fetchPatient = async (id: string) =>
  Api.patientsSDK.getPatientDataById({
    params: { id },
  });

const routes: RouteObject[] = [
  {
    index: true,
    element: <PatientsList />,
  },
  {
    path: "add",
    element: <AddPatient />,
  },
  {
    path: "edit/:id",
    element: <EditPatient />,
    loader: async ({ params }) => {
      const { id } = params;
      if (!id) throw new Error("Id is required for this route");
      const patient = await fetchPatient(id);
      return {
        patient,
      };
    },
    errorElement: <PatientRouteError title="The patient could not be loaded" />,
  },
  {
    path: ":id/medical-histories",
    children: medicalHistoryRoutes,
  },
];
export default routes;

export const patientsLinks = [
  {
    main: true,
    pageName: "Patients",
    path: "/patients",
    icon: <SectionIcon.patients />,
  },
  {
    main: false,
    pageName: "Add patient",
    path: "/patients/add",
    icon: <SectionIcon.patients />,
  },

  {
    main: false,
    pageName: "Edit patient",
    path: "/patients/edit/:id",
    icon: <SectionIcon.patients />,
  },
  ...appointmentsLinks,
] as const;

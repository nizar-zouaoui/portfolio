import { Navigate, RouteObject } from "react-router";

import actsRoutes, { actsLinks } from "pages/Acts";
import patientRoutes, { patientsLinks } from "pages/Patients";
import {
  myPracticeRoutes,
  practiceLinks,
  practicesRoutes,
} from "pages/Practices";

const routes: RouteObject[] = [
  {
    path: "/patients",
    children: patientRoutes,
  },
  {
    path: "/acts",
    children: actsRoutes,
  },
  {
    path: "/practice",
    children: myPracticeRoutes,
  },
  {
    path: "/practices",
    children: practicesRoutes,
  },
  {
    path: "*",
    element: <Navigate to="/" />, // Redirect to login if route doesn't match
  },
];

export default routes;

export const privateLinks = [
  ...patientsLinks,
  ...actsLinks,
  ...practiceLinks,
] as const;

import { Navigate, RouteObject } from "react-router";

import Icons from "@nizar-repo/ui/src/components/Icons";
import LoginPage from "pages/Login";

const routes: RouteObject[] = [
  {
    path: "login",
    element: <LoginPage />,
  },
  {
    path: "*",
    element: <Navigate to="/login" />, // Redirect to login if route doesn't match
  },
];

export default routes;

export const authLinks = [
  {
    main: true,
    pageName: "Sign in",
    path: "/login",
    icon: <Icons.User />,
  },
] as const;

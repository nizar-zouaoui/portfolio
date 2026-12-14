import { Navigate, RouteObject } from "react-router";

import { Icon } from "@nizar-repo/ui";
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
    icon: <Icon name="user" size="lg" />,
  },
] as const;

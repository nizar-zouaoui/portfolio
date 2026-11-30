import { useMemo } from "react";
import { createBrowserRouter, RouteObject } from "react-router";
import { RouterProvider } from "react-router/dom";

import useAccess from "contexts/AuthContext/useAccess";
import useAuth from "contexts/AuthContext/useAuth";

import Layout from "components/Layout";

import getChildRoutes from "./getChildRoutes";

const AppRouter = () => {
  const { isAuthenticated, hasClinicAccess } = useAuth();
  const hasPractice = Boolean(useAccess().practiceId);

  const routes = useMemo<RouteObject[]>(
    () => [
      {
        path: "/",
        element: <Layout />,
        children: getChildRoutes({
          isAuthenticated,
          hasClinicAccess,
          hasPractice,
        }),
      },
    ],
    [isAuthenticated, hasClinicAccess, hasPractice]
  );

  const router = useMemo(
    () =>
      createBrowserRouter(routes, {
        basename: "/dashboard",
      }),
    [routes]
  );

  return <RouterProvider router={router} />;
};

export default AppRouter;

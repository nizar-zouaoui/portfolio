import { RouteObject } from "react-router";

import Layout from "components/Layout";
import RouteError from "components/RouteError";

import getChildRoutes from "./getChildRoutes";

/**
 * The frame (Layout) around every page. While the first page's data loads
 * the frame shows its Loader (hydrate fallback); a route that fails shows
 * RouteError inside the frame, unless the route gives its own.
 */
export const appRoutes = (access: Parameters<typeof getChildRoutes>[0]): RouteObject[] => [
  {
    path: "/",
    element: <Layout />,
    hydrateFallbackElement: <Layout loading />,
    children: [
      {
        errorElement: <RouteError />,
        children: getChildRoutes(access),
      },
    ],
  },
];

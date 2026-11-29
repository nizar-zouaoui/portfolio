import { Navigate, RouteObject } from "react-router";

import AwaitingAccess from "pages/AwaitingAccess";

import publicRoutes from "../PublicRoutes";

/**
 * Routes of a signed-in account that has no clinic access yet: the waiting
 * page at "/", the public pages, and nothing else (no patients, acts or
 * appointments).
 */
const routes: RouteObject[] = [
  { index: true, element: <AwaitingAccess /> },
  ...publicRoutes.filter((route) => !route.index),
  { path: "*", element: <Navigate to="/" replace /> },
];

export default routes;

import { RouteObject } from "react-router";

import authRoutes from "../AuthRoutes";
import awaitingAccessRoutes from "../AwaitingAccessRoutes";
import privateRoutes from "../PrivateRoutes";
import publicRoutes from "../PublicRoutes";

type Access = { isAuthenticated: boolean; hasClinicAccess: boolean };

/**
 * Signed out: public pages and login. Signed in with clinic access: public
 * pages and the clinic pages. Signed in without access: the waiting page.
 */
const getChildRoutes = ({
  isAuthenticated,
  hasClinicAccess,
}: Access): RouteObject[] => {
  if (!isAuthenticated) return [...publicRoutes, ...authRoutes];
  if (!hasClinicAccess) return awaitingAccessRoutes;
  return [...publicRoutes, ...privateRoutes];
};

export default getChildRoutes;

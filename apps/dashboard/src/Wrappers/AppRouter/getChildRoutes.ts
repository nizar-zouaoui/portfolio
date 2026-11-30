import { RouteObject } from "react-router";

import authRoutes from "../AuthRoutes";
import awaitingAccessRoutes from "../AwaitingAccessRoutes";
import { getPrivateRoutes } from "../PrivateRoutes";
import publicRoutes from "../PublicRoutes";

type Access = {
  isAuthenticated: boolean;
  hasClinicAccess: boolean;
  /** The token carries a practiceId (the clinical data is the practice's). */
  hasPractice: boolean;
};

/**
 * Signed out: public pages and login. Signed in with clinic access: public
 * pages and the clinic pages (the No practice notice on the clinical ones
 * when the account is in no practice). Signed in without access: the
 * waiting page.
 */
const getChildRoutes = ({
  isAuthenticated,
  hasClinicAccess,
  hasPractice,
}: Access): RouteObject[] => {
  if (!isAuthenticated) return [...publicRoutes, ...authRoutes];
  if (!hasClinicAccess) return awaitingAccessRoutes;
  return [...publicRoutes, ...getPrivateRoutes({ hasPractice })];
};

export default getChildRoutes;

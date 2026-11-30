import { authLinks } from "Wrappers/AuthRoutes";
import { privateLinks } from "Wrappers/PrivateRoutes";
import { homeLinks, publicLinks } from "Wrappers/PublicRoutes";

import { Access } from "helpers/clinicAccess";

const filteredLinks = [...homeLinks, ...privateLinks].filter(
  ({ main }) => main === true
);
export const sideBarLinks = [...filteredLinks];
export const links = [...publicLinks, ...privateLinks, ...authLinks] as const;

/**
 * The sidebar entries the account may open: entries without `requires` for
 * everyone, the others only when `can(requires)`.
 */
export const visibleSideBarLinks = (can: (access: Access) => boolean) =>
  sideBarLinks.filter((link) => !("requires" in link) || can(link.requires));

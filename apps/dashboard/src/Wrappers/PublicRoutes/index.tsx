import { RouteObject } from "react-router";

import AboutUs from "pages/AboutUs";
import Home from "pages/Home";

import { SectionIcon } from "components/Layout/sectionIcons";

const routes: RouteObject[] = [
  {
    index: true,
    element: <Home />,
  },
  {
    path: "/about-us",
    element: <AboutUs />,
  },
];

export default routes;

export const homeLinks = [
  {
    main: true,
    pageName: "Home",
    path: "/",
    icon: <SectionIcon.home />,
  },
] as const;

export const aboutUsLinks = [
  {
    main: true,
    pageName: "About us",
    path: "/about-us",
    icon: <SectionIcon.about />,
  },
] as const;
export const publicLinks = [...homeLinks, ...aboutUsLinks] as const;

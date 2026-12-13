import type { Gallery } from "./types";
import Brand from "../components/Brand";

/** The previews link nowhere: their links point at "#". */
const HOME = "#";

export const gallery: Gallery = {
  root: "dn-brand",
  items: [
    <Brand href={HOME} />,
    <Brand href={HOME} size="sm" />,
    <Brand href={HOME} size="rail" />,
    <Brand href={HOME} size="sm" tag="Dashboard" />,
    <Brand href={HOME} />,
    <Brand href={HOME} className="is-focus" />,
    <Brand href={HOME} size="lg" />,
    // Dark theme.
    <Brand href={HOME} />,
    <Brand href={HOME} size="sm" tag="Dashboard" />,
    <Brand href={HOME} size="rail" />,
  ],
};

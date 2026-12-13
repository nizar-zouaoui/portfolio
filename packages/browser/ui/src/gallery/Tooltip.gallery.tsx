import type { Gallery } from "./types";
import Button from "../components/Button";
import Tooltip from "../components/Tooltip";

const trigger = (label: string, icon: "archive" | "sidebar" | "calendar") => (
  <Button type="button" variant="secondary" size="sm" icon={icon} aria-label={label} />
);

export const gallery: Gallery = {
  root: "dn-tooltip-anchor",
  items: [
    <Tooltip label="Archive" placement="top" open>
      {trigger("Archive", "archive")}
    </Tooltip>,
    <Tooltip label="Collapse the menu" placement="bottom" open>
      {trigger("Collapse the menu", "sidebar")}
    </Tooltip>,
    <Tooltip label="Calendar" placement="right" open>
      {trigger("Calendar", "calendar")}
    </Tooltip>,
    // Dark theme
    <Tooltip label="Archive" open>
      {trigger("Archive", "archive")}
    </Tooltip>,
  ],
};

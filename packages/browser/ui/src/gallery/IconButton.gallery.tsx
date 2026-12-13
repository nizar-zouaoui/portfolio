import type { Gallery } from "./types";
import type { IconName } from "../components/Icon";
import IconButton, { type IconButtonVariant } from "../components/IconButton";

const row = (variant: IconButtonVariant, label: string, icon: IconName) => [
  <IconButton variant={variant} label={label} icon={icon} />,
  <IconButton variant={variant} label={label} icon={icon} className="is-hover" />,
  <IconButton variant={variant} label={label} icon={icon} className="is-focus" />,
  <IconButton variant={variant} label={label} icon={icon} className="is-pressed" />,
  <IconButton variant={variant} label={label} icon={icon} disabled />,
];

export const gallery: Gallery = {
  root: "dn-icon-button",
  items: [
    ...row("outline", "Edit", "edit"),
    ...row("quiet", "Close", "x"),
    ...row("primary", "Add patient", "plus"),
    ...row("destructive-quiet", "Archive", "archive"),
    // Sizes
    <IconButton size="sm" label="Close" icon="x" />,
    <IconButton label="Close" icon="x" />,
    <IconButton size="lg" label="Close" icon="x" />,
    <IconButton variant="outline" size="sm" label="Open the menu" icon="menu" />,
    <IconButton variant="outline" label="Open the menu" icon="menu" />,
    <IconButton variant="outline" size="lg" label="Open the menu" icon="menu" />,
    // In use
    <IconButton size="sm" label="Close" icon="x" />,
    <IconButton variant="outline" size="lg" label="Open the menu" icon="menu" />,
    <IconButton label="Collapse the sidebar" icon="sidebar" />,
    <IconButton size="sm" label="Remove Orthodontics" icon="x" />,
    // Dark theme
    <IconButton variant="outline" label="Edit" icon="edit" />,
    <IconButton label="Close" icon="x" />,
    <IconButton variant="primary" label="Add patient" icon="plus" />,
    <IconButton variant="destructive-quiet" label="Archive" icon="archive" />,
    <IconButton label="Close" icon="x" className="is-hover" />,
    <IconButton variant="outline" label="Edit" icon="edit" className="is-focus" />,
    <IconButton variant="outline" label="Edit" icon="edit" disabled />,
  ],
};

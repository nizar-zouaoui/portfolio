import React from "react";

export interface ICard extends React.HTMLAttributes<HTMLElement> {
  /** The element: a plain box, a section (give it a name) or an article. */
  as?: "div" | "section" | "article";
  /** "none" for a card whose content sets its own padding (a table). */
  padding?: "default" | "none";
}

/**
 * The one card of both apps: one radius, one padding, one light shadow and
 * one dark surface (the stylesheet's `unified-card`, padding p-6).
 */
const Card: React.FC<ICard> = ({
  as: Tag = "div",
  padding = "default",
  className = "",
  children,
  ...rest
}) => (
  <Tag
    className={`unified-card ${padding === "default" ? "p-6" : ""} ${className}`
      .replace(/\s+/g, " ")
      .trim()}
    {...rest}
  >
    {children}
  </Tag>
);

export default Card;

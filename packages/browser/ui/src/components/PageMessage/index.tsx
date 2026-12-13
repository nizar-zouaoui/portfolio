import React, { useId } from "react";

import Icon, { type IconName } from "../Icon";
import { cx } from "../../utils/classNames";

export type PageMessageTone = "default" | "success" | "warning" | "error" | "info";

/** The disc's icon of each tone when none is given. */
const TONE_ICONS: Record<PageMessageTone, IconName> = {
  default: "info",
  success: "check-circle",
  warning: "clock",
  error: "x-circle",
  info: "info",
};

export type PageMessageProps = Omit<React.HTMLAttributes<HTMLElement>, "title"> & {
  /** What is true now, in a few words ("Waiting for access", "This link did not work"). */
  title: React.ReactNode;
  /** The product's sentence under the title. */
  text?: React.ReactNode;
  /** Default (teal), success (an ending), warning (waiting), error (a failure or a refusal), info (a fact). */
  tone?: PageMessageTone;
  /** The disc's icon: a name of the set or an icon element. Default: the tone's. */
  icon?: IconName | React.ReactElement;
  /** `1` when the message is the page (default), `2` under the page's own h1. */
  headingLevel?: 1 | 2;
  /** The id of the title (it labels the section); generated when left out. */
  titleId?: string;
  /** No frame (`dn-message--plain`): inside a Card, a Dialog or a page that already has one. */
  plain?: boolean;
  /** Left aligned with a 48px disc (`dn-message--start`): a status above more content. */
  start?: boolean;
  /** CardRows (Dentist, Practice, Time ...), shown in a `<dl class="dn-message__details">`. */
  details?: React.ReactNode;
  /** Someone else's words: a caption ("Reason given by the administrator:") and the quote. */
  quote?: { label: React.ReactNode; text: React.ReactNode };
  /** The way on: one main Button or ButtonLink, a second only where the product has one (secondary first). */
  actions?: React.ReactNode;
  /** @deprecated Use `actions`. */
  action?: React.ReactNode;
  /** The answer of an action on this page ("a new link is on its way"), announced (`role="status"`). */
  status?: React.ReactNode;
  /** Small print under the actions. */
  foot?: React.ReactNode;
};

const shown = (node: React.ReactNode) => node !== undefined && node !== null && node !== false && node !== "";

/**
 * A page, or a whole card, that is one message (`dn-message`): a tone disc,
 * the title, the sentence, optional details, a quote, the way on, its answer
 * and small print. A `<section>` labelled by its title.
 */
const PageMessage = ({
  title,
  text,
  tone = "default",
  icon,
  headingLevel = 1,
  titleId,
  plain = false,
  start = false,
  details,
  quote,
  actions,
  action,
  status,
  foot,
  className,
  ...rest
}: PageMessageProps) => {
  const generated = useId();
  const id = titleId ?? `${generated}-title`;
  const Heading = headingLevel === 2 ? "h2" : "h1";
  const way = actions ?? action;
  return (
    <section
      className={cx(
        "dn-message",
        tone !== "default" && `dn-message--${tone}`,
        plain && "dn-message--plain",
        start && "dn-message--start",
        className,
      )}
      aria-labelledby={id}
      {...rest}
    >
      <span className="dn-message__icon" aria-hidden="true">
        {icon === undefined || typeof icon === "string" ? <Icon name={icon ?? TONE_ICONS[tone]} /> : icon}
      </span>
      <div className="dn-message__body">
        <Heading className="dn-message__title" id={id}>
          {title}
        </Heading>
        {shown(text) && <p className="dn-message__text">{text}</p>}
      </div>
      {shown(details) && <dl className="dn-message__details">{details}</dl>}
      {quote && (
        <figure className="dn-message__quote">
          <figcaption className="dn-message__quote-label">{quote.label}</figcaption>
          <blockquote>{quote.text}</blockquote>
        </figure>
      )}
      {shown(way) && <div className="dn-message__actions">{way}</div>}
      {shown(status) && (
        <p className="dn-message__status" role="status">
          {status}
        </p>
      )}
      {shown(foot) && <p className="dn-message__foot">{foot}</p>}
    </section>
  );
};

export default PageMessage;

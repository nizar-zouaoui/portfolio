"use client";
import type { ReactNode } from "react";

import { useIsPhone } from "@nizar-repo/ui";

type Props = {
  title: ReactNode;
  /** One line under the title, in the muted colour. */
  sub?: ReactNode;
  /** "center" (sign-in, sign-up, the email and password pages) or "start" (profile, application). */
  align?: "center" | "start";
  /** The h1's id, when a form is named by it. */
  id?: string;
  /** Visually hidden: the page is named for screen readers only. */
  hidden?: boolean;
};

/**
 * A patient page's own heading (h1 and its line), as the boards draw it
 * above the card: the page-title type, its phone size under 600px.
 */
const PageHead = ({ title, sub, align = "center", id, hidden = false }: Props) => {
  const phone = useIsPhone();
  const titleClass = `m-0 ${phone ? "text-page-title-phone" : "text-page-title"}`;
  if (hidden)
    return (
      <h1 id={id} className="sr-only">
        {title}
      </h1>
    );
  return (
    <div className={align === "center" ? "flex flex-col items-center gap-2 text-center" : "flex flex-col gap-1"}>
      <h1 id={id} className={titleClass}>
        {title}
      </h1>
      {sub && <p className="m-0 text-body text-text-muted">{sub}</p>}
    </div>
  );
};

export default PageHead;

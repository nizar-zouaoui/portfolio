import React from "react";

export interface IPageHeader {
  /** The page's one `h1`: the menu entry's name, or the action of a form ("Add patient"). */
  title: React.ReactNode;
  /** One line under the title: a short description or a count ("11 patients"). */
  description?: React.ReactNode;
  icon?: React.ReactNode;
  /** The page's main action, on the right ("Add New Patient"). */
  actions?: React.ReactNode;
  className?: string;
}

/**
 * The top of a page: icon, the page's only `h1`, one line of description and
 * the main action on the right. Compact, no band, no shadow.
 */
const PageHeader: React.FC<IPageHeader> = ({
  title,
  description,
  icon,
  actions,
  className = "",
}) => (
  <header className={`page-header ${className}`.trim()}>
    <div className="flex min-w-0 items-start gap-3">
      {icon && (
        <span
          aria-hidden="true"
          className="mt-1 flex h-7 w-7 shrink-0 items-center justify-center text-primary-600 sm:h-8 sm:w-8 dark:text-primary-400 [&>svg]:h-6 [&>svg]:w-6"
        >
          {icon}
        </span>
      )}
      <div className="min-w-0">
        <h1 className="page-title">{title}</h1>
        {description && <p className="page-description">{description}</p>}
      </div>
    </div>
    {actions && (
      <div className="flex flex-wrap items-center gap-2">{actions}</div>
    )}
  </header>
);

export default PageHeader;

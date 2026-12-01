import React from "react";

import Link from "next/link";
export interface LinkProp {
  path: string;
  pageName: string;
}

const Links: React.FC<{ links: LinkProp[] }> = React.memo(({ links }) => {
  return (
    <>
      {links.map(({ pageName, path }) => (
        <Link key={`${path}-${pageName}`} href={path} className="nav-link">
          {pageName}
        </Link>
      ))}
    </>
  );
});

Links.displayName = "Links";

export default Links;

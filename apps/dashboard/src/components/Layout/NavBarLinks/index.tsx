import React from "react";
import { Link } from "react-router";
export interface LinkProp {
  path: string;
  pageName: string;
  icon?: React.ReactNode;
}

const NavBarLinks: React.FC<{ links: LinkProp[] }> = React.memo(({ links }) => {
  return (
    <>
      {links.map(({ pageName, path }) => (
        <Link key={`${path}-${pageName}`} to={path} className="nav-link">
          {pageName}
        </Link>
      ))}
    </>
  );
});

NavBarLinks.displayName = "NavBarLinks";

export default NavBarLinks;

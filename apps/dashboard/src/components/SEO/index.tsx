import React from "react";

import { ISEO } from "./interface";
import { dashboardTitle } from "./title";

// React 19 hoists <title> and <meta> rendered anywhere in the tree into
// <head>, which replaces react-helmet-async.
const SEOHelmet: React.FC<ISEO> = ({ description, title }) => {
  return (
    <>
      <title>{dashboardTitle(title)}</title>
      <meta name="description" content={description} />
    </>
  );
};

export default SEOHelmet;

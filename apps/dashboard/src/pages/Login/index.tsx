import React from "react";

import Login from "components/Login";
import SEOHelmet from "components/SEO";

const LoginPage: React.FC = () => {
  return (
    <>
      <SEOHelmet
        title="Sign in"
        description="Sign in to the Dentini dashboard."
      />
      <Login />
    </>
  );
};

export default LoginPage;

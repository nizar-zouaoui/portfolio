import React from "react";

import Login from "components/Login";
import SEOHelmet from "components/SEO";

const LoginPage: React.FC = () => {
  return (
    <>
      <SEOHelmet
        title="Login"
        description="Login page is destined to authenticate the user."
      />
      <Login />
    </>
  );
};

export default LoginPage;

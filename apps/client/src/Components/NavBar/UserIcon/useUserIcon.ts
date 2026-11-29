import { useContext, useState } from "react";

import { AuthContext } from "Contexts/AuthContext";

import { useAuthStatus } from "hooks/useAuthStatus";

const useUserIcon = () => {
  const authContext = useContext(AuthContext);
  const logout = authContext?.logout;
  const userData = authContext?.userData ?? null;
  // The readable AUTH_STATUS cookie: known on the public pages too, where
  // there is no AuthProvider (and so no session refresh) above the navbar.
  const hasSession = useAuthStatus();
  const [dropdownOpen, setDropdownOpen] = useState(false);

  const handleLogout = () => {
    if (logout) {
      logout();
    }
    setDropdownOpen(false);
  };

  return {
    hasSession,
    userData,
    dropdownOpen,
    setDropdownOpen,
    handleLogout,
  };
};

export default useUserIcon;

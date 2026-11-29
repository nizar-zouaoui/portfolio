import { useContext, useState } from "react";

import { AuthContext } from "Contexts/AuthContext";

const useUserIcon = () => {
  const authContext = useContext(AuthContext);
  const logout = authContext?.logout;
  const userData = authContext?.userData ?? null;
  const [dropdownOpen, setDropdownOpen] = useState(false);

  const handleLogout = () => {
    if (logout) {
      logout();
    }
    setDropdownOpen(false);
  };

  return {
    userData,
    dropdownOpen,
    setDropdownOpen,
    handleLogout,
  };
};

export default useUserIcon;

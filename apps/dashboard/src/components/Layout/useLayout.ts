import useToastContext from "@nizar-repo/toast/Context/useToastContext";
import useAuth from "contexts/AuthContext/useAuth";

const useLayout = () => {
  const { isAuthenticated, hasClinicAccess } = useAuth();
  const { toasts } = useToastContext();
  return {
    isAuthenticated,
    hasClinicAccess,
    toasts,
  };
};

export default useLayout;

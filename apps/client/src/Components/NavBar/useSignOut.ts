"use client";

import { useContext, useState } from "react";

import { forgetWelcome } from "@nizar-repo/ui";
import { AuthContext } from "Contexts/AuthContext";
import { deleteSession } from "Contexts/AuthContext/sessionHandlers";

import { useRouter } from "next/navigation";

import { notifyAuthStatusChanged } from "hooks/useAuthStatus";

/**
 * Sign out from the account menu or the phone sheet, then the landing page
 * (proposal P15). Inside an AuthProvider its logout does both (and clears
 * the session query); on a public page the session is ended here. The
 * session is shared with the dashboard, so this signs out of both.
 */
const useSignOut = () => {
  const logout = useContext(AuthContext)?.logout;
  const router = useRouter();
  const [signingOut, setSigningOut] = useState(false);

  const signOut = async () => {
    if (logout) {
      logout();
      return;
    }
    setSigningOut(true);
    try {
      await deleteSession();
      forgetWelcome();
      router.push("/");
    } catch {
      // The request did not go through: the status cookie is still there,
      // so the bar keeps showing the signed-in controls.
    } finally {
      notifyAuthStatusChanged();
      setSigningOut(false);
    }
  };

  return { signOut, signingOut };
};

export default useSignOut;

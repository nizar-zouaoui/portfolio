"use client";

import { ToastProvider } from "@nizar-repo/toast/Context/ToastContext";
import { DarkModeProvider } from "@nizar-repo/ui";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import ConfirmEmailNotice from "Components/EmailConfirmation/ConfirmEmailNotice";
import Navbar from "Components/NavBar";
import { AuthProvider } from "Contexts/AuthContext";

// "offlineFirst" keeps the react-query 3 behaviour of running a request even
// when the browser reports being offline (v4+ defaults to pausing it).
const queryClient = new QueryClient({
  defaultOptions: {
    queries: { networkMode: "offlineFirst" },
    mutations: { networkMode: "offlineFirst" },
  },
});

export default function AppLayout({
  children,
}: {
  children: React.ReactNode;
}): React.JSX.Element {
  return (
    <>
      <QueryClientProvider client={queryClient}>
        <DarkModeProvider>
          <ToastProvider>
            <AuthProvider>
              <Navbar />
              <ConfirmEmailNotice />
              {children}
            </AuthProvider>
          </ToastProvider>
        </DarkModeProvider>
      </QueryClientProvider>
    </>
  );
}

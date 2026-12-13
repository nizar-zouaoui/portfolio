"use client";

import { ToastProvider } from "@nizar-repo/toast/Context/ToastContext";
import { ConfirmProvider, DarkModeProvider } from "@nizar-repo/ui";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import SiteShell from "Components/NavBar";
import AuthBridge from "Components/NavBar/AuthBridge";
import { AuthProvider } from "Contexts/AuthContext";

// "offlineFirst" keeps the react-query 3 behaviour of running a request even
// when the browser reports being offline (v4+ defaults to pausing it).
const queryClient = new QueryClient({
  defaultOptions: {
    queries: { networkMode: "offlineFirst" },
    mutations: { networkMode: "offlineFirst" },
  },
});

/**
 * The account pages (sign in, book, appointments, profile, application and
 * the like): the patient site's frame with the warning bar. The
 * AuthProvider sits inside the frame's `<main>`, so its loader shows inside
 * the frame while the session is asked; the AuthBridge hands the session up
 * to the bar and the warning bar.
 */
export default function AppLayout({
  children,
}: {
  children: React.ReactNode;
}): React.JSX.Element {
  return (
    <QueryClientProvider client={queryClient}>
      <DarkModeProvider bare>
        <ToastProvider>
          <ConfirmProvider>
            <SiteShell warningBar>
              <AuthProvider>
                <AuthBridge />
                {children}
              </AuthProvider>
            </SiteShell>
          </ConfirmProvider>
        </ToastProvider>
      </DarkModeProvider>
    </QueryClientProvider>
  );
}

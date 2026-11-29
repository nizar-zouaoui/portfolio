"use client";

import { ToastProvider } from "@nizar-repo/toast/Context/ToastContext";
import { DarkModeProvider } from "@nizar-repo/ui";
import Navbar from "Components/NavBar";
import ThemeScript from "Components/ThemeScript";
import { AuthProvider } from "Contexts/AuthContext";
import { QueryClient, QueryClientProvider } from "react-query";

const queryClient = new QueryClient();

export default function AppLayout({
  children,
}: {
  children: React.ReactNode;
}): JSX.Element {
  return (
    <>
      <ThemeScript />
      <QueryClientProvider client={queryClient}>
        <DarkModeProvider>
          <ToastProvider>
            <AuthProvider>
              <Navbar />
              {children}
            </AuthProvider>
          </ToastProvider>
        </DarkModeProvider>
      </QueryClientProvider>
    </>
  );
}

import { createRoot } from "react-dom/client";

import { ToastProvider } from "@nizar-repo/toast/Context/ToastContext";
import { ConfirmProvider, DarkModeProvider } from "@nizar-repo/ui";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";

import "./index.css";

import { AuthProvider } from "./contexts/AuthContext";
import AppRouter from "./Wrappers/AppRouter";

// "offlineFirst" keeps the react-query 3 behaviour of running a request even
// when the browser reports being offline (v4+ defaults to pausing it).
const queryClient = new QueryClient({
  defaultOptions: {
    queries: { networkMode: "offlineFirst" },
    mutations: { networkMode: "offlineFirst" },
  },
});

createRoot(document.getElementById("root")!).render(
  // <StrictMode>
  <QueryClientProvider client={queryClient}>
    {/* bare: no wrapper element; the DashboardShell has the page's <main>. */}
    <DarkModeProvider bare>
      <ToastProvider>
        <ConfirmProvider>
          <AuthProvider>
            <AppRouter />
          </AuthProvider>
        </ConfirmProvider>
      </ToastProvider>
    </DarkModeProvider>
  </QueryClientProvider>,
  // </StrictMode>
);

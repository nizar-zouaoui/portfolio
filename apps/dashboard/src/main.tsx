import "@nizar-repo/tailwindcss-config/tailwind/styles/globals.css";
import { ToastProvider } from "@nizar-repo/toast/Context/ToastContext";
import { DarkModeProvider } from "@nizar-repo/ui";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { createRoot } from "react-dom/client";
import { AuthProvider } from "./contexts/AuthContext";
import { PageHeaderProvider } from "./contexts/PageHeaderContext";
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
    <PageHeaderProvider>
      <DarkModeProvider>
        <ToastProvider>
          <AuthProvider>
            <AppRouter />
          </AuthProvider>
        </ToastProvider>
      </DarkModeProvider>
    </PageHeaderProvider>
  </QueryClientProvider>
  // </StrictMode>
);

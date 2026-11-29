/* eslint-disable react-refresh/only-export-components -- test helpers, never part of the app bundle */
import type { ReactNode } from "react";
import { useContext } from "react";
import {
  createMemoryRouter,
  MemoryRouter,
  type RouteObject,
  RouterProvider,
} from "react-router";

import { ToastContext, ToastProvider } from "@nizar-repo/toast/Context/ToastContext";
import Toasts from "@nizar-repo/toast/Toasts";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { render, type RenderResult } from "@testing-library/react";
import { AuthContext, type AuthContextType } from "contexts/AuthContext";
import { PageHeaderProvider } from "contexts/PageHeaderContext";

export const makeAuth = (
  overrides: Partial<AuthContextType> = {}
): AuthContextType => ({
  token: "token",
  isAuthenticated: true,
  hasClinicAccess: true,
  logout: () => {},
  refreshSession: () => {},
  login: () => {},
  classicLoginLoading: false,
  userData: { email: "doctor@example.com", username: "doctor" },
  ...overrides,
});

export const makeQueryClient = () =>
  new QueryClient({
    defaultOptions: { queries: { retry: false }, mutations: { retry: false } },
  });

/** Shows the toasts of the surrounding ToastProvider, as the layout does. */
const ToastOutlet = () => {
  const context = useContext(ToastContext);
  return <Toasts toasts={context?.toasts ?? []} />;
};

type Options = {
  auth?: Partial<AuthContextType>;
  queryClient?: QueryClient;
};

const Providers = ({
  children,
  auth,
  queryClient,
}: { children: ReactNode } & Required<Pick<Options, "queryClient">> &
  Pick<Options, "auth">) => (
  <QueryClientProvider client={queryClient}>
    <PageHeaderProvider>
      <ToastProvider>
        <AuthContext.Provider value={makeAuth(auth)}>
          {children}
          <ToastOutlet />
        </AuthContext.Provider>
      </ToastProvider>
    </PageHeaderProvider>
  </QueryClientProvider>
);

/** Renders a component with query client, toasts, page header, auth and a router. */
export const renderWithProviders = (
  ui: ReactNode,
  { route = "/", ...options }: Options & { route?: string } = {}
): RenderResult & { queryClient: QueryClient } => {
  const queryClient = options.queryClient ?? makeQueryClient();
  const result = render(
    <Providers auth={options.auth} queryClient={queryClient}>
      <MemoryRouter initialEntries={[route]}>{ui}</MemoryRouter>
    </Providers>
  );
  return { ...result, queryClient };
};

/** Renders route objects (with their loaders) in a memory data router. */
export const renderRoutes = (
  routes: RouteObject[],
  { route = "/", ...options }: Options & { route?: string } = {}
) => {
  const queryClient = options.queryClient ?? makeQueryClient();
  const router = createMemoryRouter(routes, { initialEntries: [route] });
  const result = render(
    <Providers auth={options.auth} queryClient={queryClient}>
      <RouterProvider router={router} />
    </Providers>
  );
  return { ...result, router, queryClient };
};

/** Renders a component that brings its own router (such as AppRouter). */
export const renderWithoutRouter = (ui: ReactNode, options: Options = {}) => {
  const queryClient = options.queryClient ?? makeQueryClient();
  const result = render(
    <Providers auth={options.auth} queryClient={queryClient}>
      {ui}
    </Providers>
  );
  return { ...result, queryClient };
};

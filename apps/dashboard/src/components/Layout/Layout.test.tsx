import { Route, Routes } from "react-router";

import { screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import usePageHeaderInit from "contexts/PageHeaderContext/usePageHeaderInit";
import { renderWithProviders } from "testing/render";
import { describe, expect, it, vi } from "vitest";

import Layout from ".";
import UserIcon from "./NavBar/UserIcon";
import PageHeader from "./PageHeader";

vi.mock("sdks", async () => (await import("testing/sdkMock")).sdkModule());

const Page = () => {
  usePageHeaderInit({
    title: "Patients",
    description: "All the patients",
    buttons: <button>Page action</button>,
  });
  return <p>page content</p>;
};

const renderLayout = (auth = {}) =>
  renderWithProviders(
    <Routes>
      <Route element={<Layout />}>
        <Route index element={<Page />} />
      </Route>
    </Routes>,
    { auth }
  );

describe("Layout", () => {
  it("shows the navbar links and the page", () => {
    renderLayout();
    expect(screen.getByRole("link", { name: "About Us" })).toHaveAttribute(
      "href",
      "/about-us"
    );
    expect(screen.getByText("page content")).toBeInTheDocument();
  });

  it("shows the sidebar and the page header to an account with clinic access", () => {
    renderLayout({ hasClinicAccess: true });
    expect(screen.getByRole("heading", { name: "Dashboard" })).toBeInTheDocument();
    expect(screen.getByRole("link", { name: "Patients" })).toBeInTheDocument();
    expect(screen.getByRole("link", { name: "Acts" })).toBeInTheDocument();
    expect(screen.getByText("All the patients")).toBeInTheDocument();
  });

  it("shows no sidebar and no page header to an account without clinic access", () => {
    renderLayout({ isAuthenticated: true, hasClinicAccess: false });
    expect(screen.queryByRole("heading", { name: "Dashboard" })).not.toBeInTheDocument();
    expect(screen.queryByRole("link", { name: "Patients" })).not.toBeInTheDocument();
    expect(screen.queryByText("All the patients")).not.toBeInTheDocument();
  });

  it("shows no sidebar to a signed-out visitor", () => {
    renderLayout({ isAuthenticated: false, hasClinicAccess: false });
    expect(screen.queryByRole("link", { name: "Acts" })).not.toBeInTheDocument();
  });
});

describe("PageHeader", () => {
  it("shows the title, the description and the buttons a page set", () => {
    renderWithProviders(
      <>
        <Page />
        <PageHeader />
      </>
    );
    expect(screen.getByText("Patients")).toBeInTheDocument();
    expect(screen.getByText("All the patients")).toBeInTheDocument();
    expect(screen.getByRole("button", { name: "Page action" })).toBeInTheDocument();
  });
});

describe("UserIcon", () => {
  it("offers a Login link to a signed-out visitor", () => {
    renderWithProviders(<UserIcon />, { auth: { userData: null } });
    expect(screen.getByRole("link", { name: "Login" })).toHaveAttribute(
      "href",
      "/login"
    );
  });

  it("shows the username and opens a menu with the email and Logout", async () => {
    const logout = vi.fn();
    renderWithProviders(<UserIcon />, {
      auth: { logout, userData: { email: "a@b.co", username: "ann" } },
    });
    await userEvent.click(screen.getByRole("button", { name: /ann/ }));
    expect(screen.getByText("a@b.co")).toBeInTheDocument();
    await userEvent.click(screen.getByRole("button", { name: "Logout" }));
    expect(logout).toHaveBeenCalledOnce();
    expect(screen.queryByText("a@b.co")).not.toBeInTheDocument();
  });

  it("shortens a long username", () => {
    renderWithProviders(<UserIcon />, {
      auth: { userData: { email: "a@b.co", username: "averylongusername" } },
    });
    expect(screen.getByRole("button", { name: "ave..." })).toBeInTheDocument();
  });
});

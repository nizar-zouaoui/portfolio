import type { ReactElement } from "react";

import { render, screen, within } from "@testing-library/react";
import ThemeScript from "Components/ThemeScript";
import { afterEach, describe, expect, it, vi } from "vitest";

import AppLayout from "./(app)/layout";
import PublicLayout from "./(public)/layout";
import RootLayout, { metadata as rootMetadata, viewport } from "./layout";
import NotFound, { metadata as notFoundMetadata } from "./not-found";

vi.mock("next/navigation", () => ({
  useRouter: () => ({ push: vi.fn() }),
  usePathname: () => "/",
}));
vi.mock("sdks", () => ({
  default: { authSDK: { classicSignIn: vi.fn(), classicSignUp: vi.fn() } },
}));
vi.mock("Contexts/AuthContext/sessionHandlers", () => ({
  createSession: vi.fn(),
  deleteSession: vi.fn(),
  updateSession: vi.fn(() => new Promise(() => {})),
}));

afterEach(() => vi.restoreAllMocks());

const findAll = (node: unknown, type: unknown): ReactElement[] => {
  const found: ReactElement[] = [];
  const walk = (value: unknown) => {
    if (Array.isArray(value)) value.forEach(walk);
    else if (value && typeof value === "object" && "props" in value) {
      const element = value as ReactElement<{ children?: unknown }>;
      if (element.type === type) found.push(element);
      walk(element.props.children);
    }
  };
  walk(node);
  return found;
};

describe("RootLayout", () => {
  const tree = RootLayout({ children: <p>page</p> });

  it("is the html element, with the lang set", () => {
    expect(tree.type).toBe("html");
    expect(tree.props.lang).toBe("en");
  });

  it("suppresses the hydration warning the theme script would cause on <html>", () => {
    expect(tree.props.suppressHydrationWarning).toBe(true);
  });

  it("renders the theme script exactly once, in the root layout", () => {
    expect(findAll(tree, ThemeScript)).toHaveLength(1);
  });

  it("renders the page inside the body", () => {
    expect(findAll(tree, "body")).toHaveLength(1);
  });

  it("names the site, and gives the light bars' colour to the browser", () => {
    expect(rootMetadata.title).toBe("Dentini");
    expect(viewport.themeColor).toBe("#ffffff");
  });
});

describe("nested layouts", () => {
  it("do not render the theme script, which would warn on client navigation", () => {
    expect(findAll(PublicLayout({ children: <p /> }), ThemeScript)).toHaveLength(0);
    expect(findAll(AppLayout({ children: <p /> }), ThemeScript)).toHaveLength(0);
  });

  it("render no script element when mounted", () => {
    const error = vi.spyOn(console, "error").mockImplementation(() => {});
    const { container } = render(
      <PublicLayout>
        <p>public page</p>
      </PublicLayout>
    );
    expect(container.querySelector("script")).toBeNull();
    expect(error).not.toHaveBeenCalled();
  });
});

describe("PublicLayout", () => {
  it("puts the page in the frame: the bar, one main, the footer", () => {
    render(
      <PublicLayout>
        <p>public page</p>
      </PublicLayout>
    );
    // One main only: the theme provider no longer wraps the app in its own.
    expect(screen.getAllByRole("main")).toHaveLength(1);
    expect(within(screen.getByRole("main")).getByText("public page")).toBeInTheDocument();
    expect(
      within(screen.getByRole("navigation", { name: "Main" })).getByRole("link", { name: "Sign in" })
    ).toBeInTheDocument();
    expect(screen.getByRole("contentinfo")).toBeInTheDocument();
  });

  it("does not request the session", async () => {
    const { updateSession } = await import(
      "Contexts/AuthContext/sessionHandlers"
    );
    render(
      <PublicLayout>
        <p>x</p>
      </PublicLayout>
    );
    expect(updateSession).not.toHaveBeenCalled();
  });
});

describe("AppLayout", () => {
  it("waits for the session before showing the page, with the loader inside the frame", () => {
    render(
      <AppLayout>
        <p>login page</p>
      </AppLayout>
    );
    expect(screen.queryByText("login page")).not.toBeInTheDocument();
    const main = screen.getByRole("main");
    expect(within(main).getByRole("status")).toHaveTextContent("Loading");
    // The frame stays while the page loads.
    expect(screen.getByRole("navigation", { name: "Main" })).toBeInTheDocument();
    expect(screen.getByRole("contentinfo")).toBeInTheDocument();
    expect(screen.getAllByRole("main")).toHaveLength(1);
  });
});

describe("The page-not-found page", () => {
  it("is a PageMessage in the frame, with two ways on", () => {
    render(<NotFound />);
    const main = screen.getByRole("main");
    const message = within(main).getByRole("region", { name: "Page not found" });
    expect(within(message).getByRole("heading", { level: 1, name: "Page not found" })).toBeInTheDocument();
    expect(message).toHaveTextContent(
      "This page does not exist, or its address has changed. Check the address, or go on from here."
    );
    expect(within(message).getByRole("link", { name: "Go to the home page" })).toHaveAttribute("href", "/");
    expect(within(message).getByRole("link", { name: "Find a dentist" })).toHaveAttribute("href", "/doctors");
    expect(screen.getByRole("navigation", { name: "Main" })).toBeInTheDocument();
    expect(screen.getByRole("contentinfo")).toBeInTheDocument();
  });

  it("is titled Page not found - Dentini", () => {
    expect(notFoundMetadata.title).toBe("Page not found - Dentini");
  });
});

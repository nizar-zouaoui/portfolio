import type { ReactElement } from "react";

import { render, screen } from "@testing-library/react";
import ThemeScript from "Components/ThemeScript";
import { afterEach, describe, expect, it, vi } from "vitest";

import AppLayout from "./(app)/layout";
import PublicLayout from "./(public)/layout";
import RootLayout from "./layout";

vi.mock("next/font/google", () => ({
  Inter: () => ({ className: "inter" }),
}));
vi.mock("next/navigation", () => ({ useRouter: () => ({ push: vi.fn() }) }));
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
  it("shows the navbar and the page, without any session machinery", () => {
    render(
      <PublicLayout>
        <p>public page</p>
      </PublicLayout>
    );
    expect(screen.getByText("public page")).toBeInTheDocument();
    expect(screen.getByRole("link", { name: "Login" })).toBeInTheDocument();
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
  it("waits for the session before showing the page", () => {
    render(
      <AppLayout>
        <p>login page</p>
      </AppLayout>
    );
    expect(screen.queryByText("login page")).not.toBeInTheDocument();
    expect(screen.getByText("Loading")).toBeInTheDocument();
  });
});

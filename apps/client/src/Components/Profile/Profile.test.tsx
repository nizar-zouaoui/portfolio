import { render, screen, waitFor, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import ProfilePage, { metadata } from "app/(app)/profile/page";
import { afterEach, describe, expect, it, vi } from "vitest";

// userEvent typing in a busy full run takes seconds; keep far from the 5 s default.
vi.setConfig({ testTimeout: 20_000 });

const { push } = vi.hoisted(() => ({ push: vi.fn() }));
vi.mock("next/navigation", () => ({
  useRouter: () => ({ push, replace: vi.fn() }),
  useSearchParams: () => new URLSearchParams(window.location.search),
}));

const PROFILE = {
  email: "ann@example.com",
  username: "ann",
  fullName: "Ann Lee",
  birthDate: "1990-04-17",
  phoneNumber: "+216 71 123 456",
};

type Route = { status?: number; body: unknown };

/** fetch as /api/profile answers: GET `get`, PATCH `patch` (records the bodies). */
const serve = ({ get, patch }: { get: Route; patch?: Route }) => {
  const sent: unknown[] = [];
  const fetchMock = vi.fn(async (url: string, init?: RequestInit) => {
    if (url !== "/api/profile") throw new Error(`unexpected ${url}`);
    if (init?.method === "PATCH") {
      sent.push(JSON.parse(String(init.body)));
      return new Response(JSON.stringify(patch!.body), { status: patch!.status ?? 200 });
    }
    return new Response(JSON.stringify(get.body), { status: get.status ?? 200 });
  });
  vi.stubGlobal("fetch", fetchMock);
  return { fetchMock, sent };
};

afterEach(() => {
  vi.unstubAllGlobals();
  vi.clearAllMocks();
  window.history.replaceState(null, "", "/");
});

describe("/profile", () => {
  it("has a title", () => {
    expect(metadata.title).toBe("Your profile - Dentini");
  });

  it("shows the email and username as they are, and the editable details", async () => {
    serve({ get: { body: PROFILE } });

    render(<ProfilePage />);

    expect(await screen.findByText("ann@example.com")).toBeInTheDocument();
    expect(screen.getByText("ann")).toBeInTheDocument();
    expect(screen.getByLabelText("Full name")).toHaveValue("Ann Lee");
    expect(screen.getByLabelText("Birth date")).toHaveValue("1990-04-17");
    expect(screen.getByLabelText("Phone number")).toHaveValue("+216 71 123 456");
    // The details form never sends the email: that has its own form.
    expect(
      within(screen.getByRole("form", { name: "Your details" })).queryByRole("textbox", { name: /email/i })
    ).not.toBeInTheDocument();
  });

  it("saves the three details, trimmed, and confirms", async () => {
    const { sent } = serve({
      get: { body: { email: "ann@example.com", username: "ann" } },
      patch: { body: PROFILE },
    });
    const user = userEvent.setup();
    render(<ProfilePage />);

    await user.type(await screen.findByLabelText("Full name"), "  Ann   Lee ");
    await user.type(screen.getByLabelText("Birth date"), "1990-04-17");
    await user.type(screen.getByLabelText("Phone number"), "+216 71 123 456");
    await user.click(screen.getByRole("button", { name: "Save profile" }));

    expect(await screen.findByText("Profile saved.")).toBeInTheDocument();
    expect(sent).toEqual([
      { fullName: "Ann Lee", birthDate: "1990-04-17", phoneNumber: "+216 71 123 456" },
    ]);
    expect(push).not.toHaveBeenCalled();
  });

  it("checks the fields before sending", async () => {
    const { sent } = serve({ get: { body: PROFILE }, patch: { body: PROFILE } });
    const user = userEvent.setup();
    render(<ProfilePage />);

    const name = await screen.findByLabelText("Full name");
    await user.clear(name);
    await user.type(name, "R2-D2");
    await user.clear(screen.getByLabelText("Phone number"));
    await user.type(screen.getByLabelText("Phone number"), "call me");
    await user.click(screen.getByRole("button", { name: "Save profile" }));

    expect(await screen.findByText(/letters, spaces, hyphens/)).toBeInTheDocument();
    expect(screen.getByText(/digits, spaces/)).toBeInTheDocument();
    expect(sent).toEqual([]);
  });

  it("shows the API's field errors on their fields", async () => {
    serve({
      get: { body: PROFILE },
      patch: {
        status: 422,
        body: { message: "Validation failed", fields: [{ path: "birthDate", msg: "Birth date from the API" }] },
      },
    });
    const user = userEvent.setup();
    render(<ProfilePage />);

    await user.click(await screen.findByRole("button", { name: "Save profile" }));

    expect(await screen.findByText("Birth date from the API")).toBeInTheDocument();
    expect(screen.getByLabelText("Birth date")).toHaveAttribute("aria-invalid", "true");
  });

  it("asks for every detail when coming from a booking, and goes back after saving", async () => {
    window.history.replaceState(null, "", "/profile?next=%2Fbook%3Fdoctor%3Damira");
    serve({
      get: { body: { email: "ann@example.com", username: "ann", fullName: "Ann Lee" } },
      patch: { body: PROFILE },
    });
    const user = userEvent.setup();
    render(<ProfilePage />);

    expect(await screen.findByText(/To book, the practice needs/)).toBeInTheDocument();
    await user.click(screen.getByRole("button", { name: "Save and continue" }));
    expect(await screen.findByText("Birth date is required")).toBeInTheDocument();

    await user.type(screen.getByLabelText("Birth date"), "1990-04-17");
    await user.type(screen.getByLabelText("Phone number"), "+216 71 123 456");
    await user.click(screen.getByRole("button", { name: "Save and continue" }));

    await waitFor(() => expect(push).toHaveBeenCalledWith("/book?doctor=amira"));
  });

  it("never follows an off-site return path", async () => {
    window.history.replaceState(null, "", "/profile?next=https%3A%2F%2Fevil.example");
    serve({ get: { body: PROFILE }, patch: { body: PROFILE } });
    const user = userEvent.setup();
    render(<ProfilePage />);

    await user.click(await screen.findByRole("button", { name: "Save profile" }));

    expect(await screen.findByText("Profile saved.")).toBeInTheDocument();
    expect(push).not.toHaveBeenCalled();
  });

  it("says when the profile cannot be loaded", async () => {
    serve({ get: { status: 502, body: { message: "The service could not be reached. Please try again." } } });

    render(<ProfilePage />);

    expect(await screen.findByRole("alert")).toHaveTextContent("The service could not be reached");
  });
});

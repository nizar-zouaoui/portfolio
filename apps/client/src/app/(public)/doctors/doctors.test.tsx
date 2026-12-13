import { render, screen, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { afterEach, describe, expect, it, vi } from "vitest";

import { PublicDoctor, PublicDoctorsPage } from "helpers/doctors";
import { findDoctor, searchDoctors } from "helpers/doctors.server";

import DoctorPageError from "./[slug]/error";
import DoctorNotFound from "./[slug]/not-found";
import DoctorPage, { generateMetadata } from "./[slug]/page";
import DoctorsPage, { metadata as searchMetadata } from "./page";

vi.mock("helpers/doctors.server", () => ({
  searchDoctors: vi.fn(),
  findDoctor: vi.fn(),
}));
// Booking not available unless a test says otherwise (BookingSection.test.tsx covers it).
vi.mock("helpers/patientApi.server", () => ({ findBookingInfo: vi.fn(async () => null) }));

const search = vi.mocked(searchDoctors);
const find = vi.mocked(findDoctor);

const doctor = (over: Partial<PublicDoctor> = {}): PublicDoctor => ({
  doctorId: "65f0000000000000000000d1",
  slug: "amira-ben-salah",
  displayName: "Amira Ben Salah",
  title: "Dr.",
  specialities: ["Orthodontics", "Implants"],
  languages: ["Arabic", "French"],
  bio: "Twenty years of practice.\nSpeaks to children gently.",
  practice: {
    name: "Smile Street",
    slug: "smile-street",
    city: "Tunis",
    street: "12 Rue de Marseille",
    postalCode: "1000",
    country: "Tunisia",
    phoneNumber: "+216 71 000 000",
  },
  ...over,
});

const page = (items: PublicDoctor[], over: Partial<PublicDoctorsPage> = {}): PublicDoctorsPage => ({
  items,
  totalCount: items.length,
  totalPages: items.length > 0 ? 1 : 0,
  currentPage: 1,
  hasNextPage: false,
  hasPreviousPage: false,
  ...over,
});

const openSearch = async (query: Record<string, string | string[]> = {}) =>
  render(await DoctorsPage({ searchParams: Promise.resolve(query) }));

const openDoctor = async (slug = "amira-ben-salah") =>
  render(await DoctorPage({ params: Promise.resolve({ slug }) }));

afterEach(() => {
  vi.clearAllMocks();
});

describe("/doctors, the doctor search", () => {
  it("has a title and a description", () => {
    expect(searchMetadata.title).toBe("Find a dentist - Dentini");
    expect(searchMetadata.description).toMatch(/city, name or speciality/);
  });

  it("is a GET form on /doctors with the city and the name or speciality", async () => {
    search.mockResolvedValue({ ok: true, page: page([]) });

    await openSearch();

    const form = screen.getByRole("search", { name: "Doctor search" });
    expect(form).toHaveAttribute("action", "/doctors");
    expect(form).toHaveAttribute("method", "get");
    expect(screen.getByLabelText("City")).toHaveAttribute("name", "city");
    expect(screen.getByLabelText("Name or speciality")).toHaveAttribute("name", "q");
    expect(screen.getByRole("button", { name: "Search" })).toHaveAttribute("type", "submit");
  });

  it("searches with the query of the address, trimmed, and fills the form with it", async () => {
    search.mockResolvedValue({ ok: true, page: page([]) });

    await openSearch({ city: "  Tunis ", q: "ortho", page: "2" });

    expect(search).toHaveBeenCalledWith({ city: "Tunis", q: "ortho", page: 2 });
    expect(screen.getByLabelText("City")).toHaveValue("Tunis");
    expect(screen.getByLabelText("Name or speciality")).toHaveValue("ortho");
  });

  it("falls back to page 1 for a page that is not a whole number from 1", async () => {
    search.mockResolvedValue({ ok: true, page: page([]) });

    for (const bad of ["0", "-1", "x", "1.5", "99999999"]) {
      await openSearch({ page: bad });
      expect(search).toHaveBeenLastCalledWith({ city: "", q: "", page: 1 });
    }
  });

  it("uses the first value when a parameter is repeated, and cuts long texts", async () => {
    search.mockResolvedValue({ ok: true, page: page([]) });

    await openSearch({ city: ["Sfax", "Tunis"], q: "x".repeat(150) });

    expect(search).toHaveBeenCalledWith({ city: "Sfax", q: "x".repeat(100), page: 1 });
  });

  it("lists each doctor with title and name, specialities, practice and city, linking to the doctor page", async () => {
    search.mockResolvedValue({
      ok: true,
      page: page([doctor(), doctor({ slug: "karim", displayName: "Karim Haddad", title: undefined, specialities: [] })]),
    });

    await openSearch();

    expect(screen.getByText("2 dentists found")).toBeInTheDocument();
    const items = within(screen.getByRole("list", { name: "Dentists" })).getAllByRole("listitem");
    expect(items).toHaveLength(2);
    const first = within(items[0]);
    expect(first.getByRole("link", { name: "Dr. Amira Ben Salah" })).toHaveAttribute(
      "href",
      "/doctors/amira-ben-salah"
    );
    expect(first.getByText("Orthodontics, Implants")).toBeInTheDocument();
    expect(first.getByText("Smile Street, Tunis")).toBeInTheDocument();
    expect(within(items[1]).getByRole("link", { name: "Karim Haddad" })).toHaveAttribute(
      "href",
      "/doctors/karim"
    );
  });

  it("shows a clear empty state with a way back to every dentist after a search", async () => {
    search.mockResolvedValue({ ok: true, page: page([]) });

    await openSearch({ city: "Nowhere" });

    expect(screen.getByText(/^No dentist matches this search\./)).toBeInTheDocument();
    expect(screen.getByRole("link", { name: "Show all dentists" })).toHaveAttribute("href", "/doctors");
    expect(screen.queryByRole("list", { name: "Dentists" })).not.toBeInTheDocument();
  });

  it("says when no dentist is listed at all", async () => {
    search.mockResolvedValue({ ok: true, page: page([]) });

    await openSearch();

    expect(screen.getByText(/No dentist is listed yet/)).toBeInTheDocument();
  });

  it("says so when the search is not available", async () => {
    search.mockResolvedValue({ ok: false });

    await openSearch({ city: "Tunis" });

    expect(screen.getByRole("alert")).toHaveTextContent(/not available right now/);
  });

  it("links to the previous and next pages, keeping the search in the address", async () => {
    search.mockResolvedValue({
      ok: true,
      page: page([doctor()], {
        totalCount: 25,
        totalPages: 3,
        currentPage: 2,
        hasNextPage: true,
        hasPreviousPage: true,
      }),
    });

    await openSearch({ city: "Tunis", q: "dr ortho", page: "2" });

    const nav = screen.getByRole("navigation", { name: "Pages" });
    expect(within(nav).getByText("Page 2 of 3")).toBeInTheDocument();
    expect(within(nav).getByRole("link", { name: "Previous page" })).toHaveAttribute(
      "href",
      "/doctors?city=Tunis&q=dr+ortho"
    );
    expect(within(nav).getByRole("link", { name: "Next page" })).toHaveAttribute(
      "href",
      "/doctors?city=Tunis&q=dr+ortho&page=3"
    );
  });

  it("has no previous link on the first page, no next link on the last, and no pages for one page", async () => {
    search.mockResolvedValueOnce({
      ok: true,
      page: page([doctor()], { totalCount: 15, totalPages: 2, currentPage: 1, hasNextPage: true }),
    });
    const { unmount } = await openSearch();
    expect(screen.queryByRole("link", { name: "Previous page" })).not.toBeInTheDocument();
    expect(screen.getByRole("link", { name: "Next page" })).toHaveAttribute("href", "/doctors?page=2");
    unmount();

    search.mockResolvedValueOnce({
      ok: true,
      page: page([doctor()], { totalCount: 15, totalPages: 2, currentPage: 2, hasPreviousPage: true }),
    });
    const second = await openSearch({ page: "2" });
    expect(screen.queryByRole("link", { name: "Next page" })).not.toBeInTheDocument();
    expect(screen.getByRole("link", { name: "Previous page" })).toHaveAttribute("href", "/doctors");
    second.unmount();

    search.mockResolvedValueOnce({ ok: true, page: page([doctor()]) });
    await openSearch();
    expect(screen.queryByRole("navigation", { name: "Pages" })).not.toBeInTheDocument();
  });

  it("offers the first page when the page asked for is past the end", async () => {
    search.mockResolvedValue({
      ok: true,
      page: page([], { totalCount: 3, totalPages: 1, currentPage: 9, hasPreviousPage: true }),
    });

    await openSearch({ city: "Tunis", page: "9" });

    expect(screen.getByRole("link", { name: "Go to the first page" })).toHaveAttribute(
      "href",
      "/doctors?city=Tunis"
    );
  });

  it("says booking happens on the dentist's page, with no booking control of its own", async () => {
    search.mockResolvedValue({ ok: true, page: page([doctor()]) });

    await openSearch();

    expect(screen.getByText(/book a free time online/)).toBeInTheDocument();
    expect(screen.queryByText(/coming/)).not.toBeInTheDocument();
    expect(screen.queryByRole("button", { name: /book/i })).not.toBeInTheDocument();
  });
});

describe("/doctors/[slug], the doctor page", () => {
  it("shows name with title, specialities, languages, bio and the practice's name, address and phone", async () => {
    find.mockResolvedValue(doctor());

    await openDoctor();

    expect(find).toHaveBeenCalledWith("amira-ben-salah");
    expect(screen.getByRole("heading", { level: 1, name: "Dr. Amira Ben Salah" })).toBeInTheDocument();
    expect(screen.getAllByText("Orthodontics, Implants").length).toBeGreaterThan(0);
    expect(screen.getByText("Arabic, French")).toBeInTheDocument();
    expect(screen.getByText(/Twenty years of practice\./)).toBeInTheDocument();
    expect(screen.getByRole("heading", { name: "Smile Street" })).toBeInTheDocument();
    expect(screen.getByText("12 Rue de Marseille, 1000 Tunis, Tunisia")).toBeInTheDocument();
    expect(screen.getByRole("link", { name: "+216 71 000 000" })).toHaveAttribute(
      "href",
      "tel:+21671000000"
    );
    expect(screen.getByRole("link", { name: /Back to the doctor search/ })).toHaveAttribute(
      "href",
      "/doctors"
    );
  });

  it("renders the bio as plain text, never as HTML", async () => {
    const bio = '<img src=x onerror="alert(1)"><script>alert(2)</script><b>bold</b>';
    find.mockResolvedValue(doctor({ bio }));

    const { container } = await openDoctor();

    expect(container.querySelector("img")).toBeNull();
    expect(container.querySelector("script")).toBeNull();
    expect(container.querySelector("b")).toBeNull();
    expect(screen.getByText(bio)).toBeInTheDocument();
    expect(container.innerHTML).toContain("&lt;script&gt;");
  });

  it("leaves out what the doctor or practice did not give", async () => {
    find.mockResolvedValue(
      doctor({
        title: undefined,
        bio: undefined,
        languages: [],
        practice: { name: "Bare Practice", slug: "bare" },
      })
    );

    await openDoctor();

    expect(screen.getByRole("heading", { level: 1, name: "Amira Ben Salah" })).toBeInTheDocument();
    // The About and practice cards stay, and say "Not given" where a value is missing.
    const about = within(screen.getByRole("region", { name: "About" }));
    expect(about.getByText("Languages").nextElementSibling).toHaveTextContent("Not given");
    const practice = within(screen.getByRole("region", { name: "Bare Practice" }));
    expect(practice.queryByText("Address")).not.toBeInTheDocument();
    expect(practice.getByText("Phone").nextElementSibling).toHaveTextContent("Not given");
    expect(screen.queryByRole("link", { name: /^\+?\d/ })).not.toBeInTheDocument();
  });

  it("without online booking for the doctor, offers no booking and says to call the practice", async () => {
    find.mockResolvedValue(doctor());

    await openDoctor();

    expect(screen.getByText(/does not take online bookings/)).toBeInTheDocument();
    expect(screen.queryByRole("heading", { name: "Book an appointment" })).not.toBeInTheDocument();
    expect(screen.queryByRole("button")).not.toBeInTheDocument();
  });

  it("is the 404 page for a slug the API does not show", async () => {
    find.mockResolvedValue(null);

    const rendering = DoctorPage({ params: Promise.resolve({ slug: "hidden-doctor" }) });

    await expect(rendering).rejects.toMatchObject({
      digest: expect.stringContaining("404"),
    });
  });

  it("has a 404 page that says the doctor was not found and links back to the search", () => {
    render(<DoctorNotFound />);

    expect(screen.getByRole("heading", { name: "Doctor not found" })).toBeInTheDocument();
    expect(screen.getByRole("link", { name: "Search for a dentist" })).toHaveAttribute(
      "href",
      "/doctors"
    );
  });

  it("takes its title and description from the profile", async () => {
    find.mockResolvedValue(doctor());

    const metadata = await generateMetadata({ params: Promise.resolve({ slug: "amira-ben-salah" }) });

    expect(metadata.title).toBe("Dr. Amira Ben Salah - Dentini");
    expect(metadata.description).toBe(
      "Dentist (Orthodontics, Implants) at Smile Street, Tunis. Address and phone number of the practice on Dentini."
    );
  });

  it("has a not-found title for a hidden doctor, revealing nothing", async () => {
    find.mockResolvedValue(null);

    const metadata = await generateMetadata({ params: Promise.resolve({ slug: "hidden" }) });

    expect(metadata).toEqual({ title: "Doctor not found - Dentini" });
  });
});

describe("/doctors/[slug], the error page", () => {
  it("says the page could not be loaded, leads back to the search and tries again", async () => {
    const retry = vi.fn();
    const quiet = vi.spyOn(console, "error").mockImplementation(() => undefined);
    render(<DoctorPageError error={new Error("practices API: 500")} retry={retry} />);

    expect(screen.getByRole("heading", { name: "This page could not be loaded" })).toBeInTheDocument();
    expect(screen.getByText("The dentist's page is not available right now. Please try again in a moment.")).toBeInTheDocument();
    expect(screen.queryByText(/500/)).not.toBeInTheDocument();
    expect(screen.getByRole("link", { name: "Back to the doctor search" })).toHaveAttribute("href", "/doctors");
    await userEvent.click(screen.getByRole("button", { name: "Try again" }));
    expect(retry).toHaveBeenCalledTimes(1);
    quiet.mockRestore();
  });
});

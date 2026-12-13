import { render, screen } from "@testing-library/react";
import { describe, expect, it } from "vitest";

import DoctorCard, { DoctorList, DoctorProfileHeader } from "./index";

describe("DoctorCard", () => {
  it("is an article named by its heading, with the name as its only link", () => {
    render(
      <DoctorList>
        <DoctorCard
          name="Dr. Amira Ben Salah"
          href="/doctors/1"
          specialities={["General dentistry", "Orthodontics"]}
          place="Clinique Dentaire du Lac, Tunis"
        />
      </DoctorList>,
    );
    expect(screen.getByRole("article", { name: "Dr. Amira Ben Salah" })).toBeInTheDocument();
    expect(screen.getAllByRole("link")).toHaveLength(1);
    expect(screen.getByRole("link", { name: "Dr. Amira Ben Salah" })).toHaveAttribute("href", "/doctors/1");
    expect(screen.getByText("General dentistry, Orthodontics")).toBeInTheDocument();
    expect(screen.getAllByRole("listitem")).toHaveLength(1);
  });
});

describe("DoctorProfileHeader", () => {
  it("is the page's h1 with the back link and the facts", () => {
    render(
      <DoctorProfileHeader
        name="Dr. Amira Ben Salah"
        specialities="General dentistry"
        place="Clinique Dentaire du Lac, Tunis"
        phoneNumber="+216 71 234 567"
        backHref="/search"
      />,
    );
    expect(screen.getByRole("heading", { level: 1, name: "Dr. Amira Ben Salah" })).toBeInTheDocument();
    expect(screen.getByRole("link", { name: "Back to the doctor search" })).toHaveAttribute("href", "/search");
    expect(screen.getByText("+216 71 234 567")).toBeInTheDocument();
  });
});

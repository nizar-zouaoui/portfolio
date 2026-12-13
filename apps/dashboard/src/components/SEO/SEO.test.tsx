import { render } from "@testing-library/react";
import { describe, expect, it } from "vitest";

import SEOHelmet from ".";
import { dashboardTitle } from "./title";

describe("SEO", () => {
  it("writes the title pattern {Page} - Dashboard", () => {
    expect(dashboardTitle("Patients")).toBe("Patients - Dashboard");
    expect(dashboardTitle("Patients - Dashboard")).toBe("Patients - Dashboard");
  });

  it("puts the title and the description in the document", () => {
    render(<SEOHelmet title="Waiting for access" description="Waiting" />);
    expect(document.title).toBe("Waiting for access - Dashboard");
    expect(document.querySelector('meta[name="description"]')).toHaveAttribute("content", "Waiting");
  });
});

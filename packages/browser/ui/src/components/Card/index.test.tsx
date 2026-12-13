import { render, screen } from "@testing-library/react";
import { describe, expect, it } from "vitest";

import Card, { CardBody, CardHeader, CardRow } from "./index";

describe("Card", () => {
  it("is a section named by its header title, with label and value rows", () => {
    render(
      <Card as="section" padding="none" aria-labelledby="c-title">
        <CardHeader title="Clinique Dentaire du Lac" titleId="c-title" />
        <CardBody>
          <CardRow term="Phone">+216 71 234 567</CardRow>
        </CardBody>
      </Card>,
    );
    const card = screen.getByRole("region", { name: "Clinique Dentaire du Lac" });
    expect(card).toHaveClass("dn-card", "dn-card--flush");
    expect(screen.getByRole("term")).toHaveTextContent("Phone");
    expect(screen.getByRole("definition")).toHaveTextContent("+216 71 234 567");
  });

  it("has a body that holds its rows and a paragraph under them with as=div", () => {
    const { container } = render(
      <Card padding="none">
        <CardBody as="div">
          <dl>
            <CardRow term="Languages">French, Arabic</CardRow>
          </dl>
          <p>Gentle, careful dentistry.</p>
        </CardBody>
      </Card>,
    );
    const body = container.querySelector(".dn-card__body");
    expect(body?.tagName).toBe("DIV");
    expect(body).toContainElement(screen.getByText("Gentle, careful dentistry."));
  });
});

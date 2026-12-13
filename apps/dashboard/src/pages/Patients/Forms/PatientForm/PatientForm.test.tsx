import { screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { renderWithProviders } from "testing/render";
import { describe, expect, it, vi } from "vitest";

import PatientForm from ".";

type User = ReturnType<typeof userEvent.setup>;

const VALID = {
  fullName: "Ann O'Brien",
  birthDate: "1990-05-01",
  phoneNumber: "20123456",
  email: "ann@example.com",
};

const field = (label: RegExp) => screen.getByLabelText(label);

const fill = async (user: User, values: Partial<typeof VALID>) => {
  if (values.fullName !== undefined) {
    await user.clear(field(/Full name/));
    if (values.fullName) await user.type(field(/Full name/), values.fullName);
  }
  if (values.birthDate !== undefined) {
    await user.clear(field(/Birth date/));
    if (values.birthDate)
      await user.type(field(/Birth date/), values.birthDate);
  }
  if (values.phoneNumber !== undefined) {
    await user.clear(field(/Phone number/));
    if (values.phoneNumber)
      await user.type(field(/Phone number/), values.phoneNumber);
  }
  if (values.email !== undefined) {
    await user.clear(field(/Email address/));
    if (values.email) await user.type(field(/Email address/), values.email);
  }
};

const save = (user: User) =>
  user.click(screen.getByRole("button", { name: /Save patient|Saving/ }));

const setup = (props: Partial<Parameters<typeof PatientForm>[0]> = {}) => {
  const onSubmit = vi.fn();
  const user = userEvent.setup();
  renderWithProviders(
    <PatientForm loading={false} onSubmit={onSubmit} {...props} />,
  );
  return { user, onSubmit };
};

describe("PatientForm validation", () => {
  it("asks for the required fields", async () => {
    const { user, onSubmit } = setup();
    await user.click(screen.getByRole("button", { name: "Save patient" }));
    expect(
      await screen.findByText("Full name is required"),
    ).toBeInTheDocument();
    expect(screen.getByText("Phone number is required")).toBeInTheDocument();
    expect(onSubmit).not.toHaveBeenCalled();
  });

  it("rejects a name shorter than two characters", async () => {
    const { user, onSubmit } = setup();
    await fill(user, { ...VALID, fullName: "A" });
    await save(user);
    expect(
      await screen.findByText("Name must be at least 2 characters"),
    ).toBeInTheDocument();
    expect(onSubmit).not.toHaveBeenCalled();
  });

  it("rejects a birth date in the future", async () => {
    const { user, onSubmit } = setup();
    await fill(user, { ...VALID, birthDate: "2999-01-01" });
    await save(user);
    expect(
      await screen.findByText("Birth date cannot be in the future"),
    ).toBeInTheDocument();
    expect(onSubmit).not.toHaveBeenCalled();
  });

  it.each(["20123456", "98765432", "71234567"])(
    "accepts the Tunisian number %s",
    async (phoneNumber) => {
      const { user, onSubmit } = setup();
      await fill(user, { ...VALID, phoneNumber });
      await save(user);
      expect(onSubmit).toHaveBeenCalledOnce();
    },
  );

  it.each(["12345678", "2012345", "201234567", "abcdefgh", "+21620123456"])(
    "rejects the phone number %s",
    async (phoneNumber) => {
      const { user, onSubmit } = setup();
      await fill(user, { ...VALID, phoneNumber });
      await save(user);
      expect(
        await screen.findByText("Please enter a valid phone number"),
      ).toBeInTheDocument();
      expect(onSubmit).not.toHaveBeenCalled();
    },
  );

  it("explains the phone format without the country prefix", () => {
    setup();
    expect(
      screen.getByText(
        "Tunisian number: the 8 digits, without the +216 prefix",
      ),
    ).toBeInTheDocument();
  });

  it("does not require the email", async () => {
    const { user, onSubmit } = setup();
    await fill(user, { ...VALID, email: "" });
    await save(user);
    expect(onSubmit).toHaveBeenCalledOnce();
  });

  it("says the email is optional, and only the email", () => {
    setup();
    expect(screen.getAllByText(/Optional/)).toHaveLength(1);
    expect(
      screen.getByText("Optional: used for appointment notifications"),
    ).toBeInTheDocument();
  });

  it("rejects a malformed email", async () => {
    const { user, onSubmit } = setup();
    await fill(user, { ...VALID, email: "ann@example" });
    await save(user);
    expect(
      await screen.findByText("Please enter a valid email address"),
    ).toBeInTheDocument();
    expect(onSubmit).not.toHaveBeenCalled();
  });

  it("accepts a long top-level domain in the email", async () => {
    const { user, onSubmit } = setup();
    await fill(user, { ...VALID, email: "ann@clinic.photography" });
    await save(user);
    expect(onSubmit).toHaveBeenCalledOnce();
  });
});

describe("PatientForm submit", () => {
  it("creating sends every field as typed", async () => {
    const { user, onSubmit } = setup();
    await fill(user, VALID);
    await save(user);
    expect(onSubmit.mock.calls[0][0]).toEqual(VALID);
  });

  it("creating sends the default birth date even when it was not touched", async () => {
    const { user, onSubmit } = setup();
    await fill(user, { fullName: "Bob", phoneNumber: "20123456", email: "" });
    await save(user);
    expect(onSubmit.mock.calls[0][0].birthDate).toMatch(/^\d{4}-\d{2}-\d{2}$/);
  });

  it("marks the button busy and says Saving while loading", () => {
    setup({ loading: true });
    expect(screen.getByRole("button", { name: "Saving..." })).toHaveAttribute("aria-busy", "true");
  });
});

describe("PatientForm editing", () => {
  const defaultValues = {
    fullName: "Ann O'Brien",
    birthDate: "1990-05-01",
    phoneNumber: "20123456",
    email: "ann@example.com",
    medicalHistoryId: "mh1",
  };

  it("shows the current values", () => {
    setup({ defaultValues });
    expect(field(/Full name/)).toHaveValue("Ann O'Brien");
    expect(field(/Birth date/)).toHaveValue("1990-05-01");
    expect(field(/Phone number/)).toHaveValue("20123456");
    expect(field(/Email address/)).toHaveValue("ann@example.com");
  });

  it("sends only the fields that changed", async () => {
    const { user, onSubmit } = setup({ defaultValues });
    await fill(user, { phoneNumber: "98765432" });
    await save(user);
    expect(onSubmit.mock.calls[0][0]).toEqual({ phoneNumber: "98765432" });
  });

  it("sends nothing when nothing changed", async () => {
    const { user, onSubmit } = setup({ defaultValues });
    await save(user);
    expect(onSubmit.mock.calls[0][0]).toEqual({});
  });

  it("leaves without saving through Cancel, a link back to the patient list", () => {
    setup({ defaultValues });
    expect(screen.getByRole("link", { name: "Cancel" })).toHaveAttribute(
      "href",
      "/patients",
    );
    expect(
      screen.queryByRole("button", { name: "Reset form" }),
    ).not.toBeInTheDocument();
  });

  it("is named by its title, the patient's name when editing", () => {
    setup({ defaultValues, title: "Ann O'Brien" });
    expect(screen.getByRole("form", { name: "Ann O'Brien" })).toBeInTheDocument();
  });

  it("shows the form-level notice above the fields", () => {
    setup({ notice: <p>This patient is already in your list</p> });
    expect(
      screen.getByText("This patient is already in your list"),
    ).toBeInTheDocument();
  });
});

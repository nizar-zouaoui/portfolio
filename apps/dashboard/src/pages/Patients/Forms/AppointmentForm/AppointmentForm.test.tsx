import { screen, waitFor, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { makeAct, makeAppointment, paged } from "testing/fixtures";
import { renderWithProviders } from "testing/render";
import { afterEach, describe, expect, it, vi } from "vitest";

import AppointmentForm from ".";

vi.mock("sdks", async () => (await import("testing/sdkMock")).sdkModule());

const scaling = makeAct({ _id: "a1", name: "Scaling", price: 80 });
const filling = makeAct({ _id: "a2", name: "Filling", price: 120.5 });
const acts = paged([scaling, filling]) as never;

type User = ReturnType<typeof userEvent.setup>;

const setup = (props: Partial<Parameters<typeof AppointmentForm>[0]> = {}) => {
  const onSubmit = vi.fn();
  const user = userEvent.setup();
  renderWithProviders(
    <AppointmentForm
      acts={acts}
      loading={false}
      onSubmit={onSubmit}
      {...props}
    />
  );
  return { user, onSubmit };
};

const addProcedure = (user: User) =>
  user.click(screen.getByRole("button", { name: "Add Medical Procedure" }));

const chooseAct = (user: User, n: number, name: string) => {
  const select = screen.getByRole("combobox", { name: `Medical Act ${n}` });
  return user.selectOptions(
    select,
    within(select).getByRole("option", { name: new RegExp(`^${name} -`) })
  );
};

const total = () => screen.getByLabelText(/Total Cost/);

const setPayment = (user: User, name: string) =>
  user.click(screen.getByRole("radio", { name }));

const fillRest = async (user: User) => {
  await user.type(
    screen.getByLabelText(/Appointment Notes/),
    "Routine cleaning visit"
  );
  await setPayment(user, "Pending");
};

const submit = (user: User, name = "Schedule Appointment") =>
  user.click(screen.getByRole("button", { name }));

afterEach(() => vi.clearAllMocks());

describe("AppointmentForm total cost", () => {
  it("starts at 0 with no procedure", () => {
    setup();
    expect(total()).toHaveValue(0);
  });

  it("becomes the price of the chosen act", async () => {
    const { user } = setup();
    await addProcedure(user);
    await chooseAct(user, 1, "Scaling");
    expect(total()).toHaveValue(80);
  });

  it("becomes the sum of the prices of the chosen acts", async () => {
    const { user } = setup();
    await addProcedure(user);
    await addProcedure(user);
    await chooseAct(user, 1, "Scaling");
    await chooseAct(user, 2, "Filling");
    expect(total()).toHaveValue(200.5);
  });

  it("follows a changed or removed procedure", async () => {
    const { user } = setup();
    await addProcedure(user);
    await addProcedure(user);
    await chooseAct(user, 1, "Scaling");
    await chooseAct(user, 2, "Filling");
    await chooseAct(user, 2, "Scaling");
    expect(total()).toHaveValue(160);
    await user.click(screen.getByRole("button", { name: "Remove procedure 1" }));
    expect(total()).toHaveValue(80);
  });

  it("is 0 when the appointment is free", async () => {
    const { user } = setup();
    await addProcedure(user);
    await chooseAct(user, 1, "Scaling");
    await setPayment(user, "Free");
    expect(total()).toHaveValue(0);
  });

  it("goes back to the sum when the appointment stops being free", async () => {
    const { user } = setup();
    await addProcedure(user);
    await chooseAct(user, 1, "Scaling");
    await setPayment(user, "Free");
    await setPayment(user, "Paid");
    expect(total()).toHaveValue(80);
  });

  it("can be overridden by typing", async () => {
    const { user } = setup();
    await addProcedure(user);
    await chooseAct(user, 1, "Scaling");
    await user.clear(total());
    await user.type(total(), "60");
    expect(total()).toHaveValue(60);
  });

  it("can be overridden while the appointment is free", async () => {
    const { user } = setup();
    await addProcedure(user);
    await chooseAct(user, 1, "Scaling");
    await setPayment(user, "Free");
    expect(total()).toBeEnabled();
    await user.clear(total());
    await user.type(total(), "10");
    expect(total()).toHaveValue(10);
  });

  it("keeps an override when only the payment status changes between pending and paid", async () => {
    const { user } = setup();
    await addProcedure(user);
    await chooseAct(user, 1, "Scaling");
    await user.clear(total());
    await user.type(total(), "60");
    await setPayment(user, "Paid");
    await setPayment(user, "Pending");
    expect(total()).toHaveValue(60);
  });

  it("is recomputed when another act is chosen after an override", async () => {
    const { user } = setup();
    await addProcedure(user);
    await chooseAct(user, 1, "Scaling");
    await user.clear(total());
    await user.type(total(), "60");
    await chooseAct(user, 1, "Filling");
    expect(total()).toHaveValue(120.5);
  });

  it("rejects a negative cost", async () => {
    const { user, onSubmit } = setup();
    await addProcedure(user);
    await chooseAct(user, 1, "Scaling");
    await fillRest(user);
    await user.clear(total());
    await user.type(total(), "-5");
    await submit(user);
    expect(await screen.findByText("Cost cannot be negative")).toBeInTheDocument();
    expect(onSubmit).not.toHaveBeenCalled();
  });
});

describe("AppointmentForm procedures", () => {
  it("starts with no procedure", () => {
    setup();
    expect(screen.queryByText("Procedure #1")).not.toBeInTheDocument();
  });

  it("adds a procedure row with a single act select and a teeth field", async () => {
    const { user } = setup();
    await addProcedure(user);
    const select = screen.getByRole("combobox", { name: "Medical Act 1" });
    expect(select).not.toHaveAttribute("multiple");
    expect(within(select).getAllByRole("option")).toHaveLength(3);
    expect(screen.getByLabelText("Affected Teeth 1")).toBeInTheDocument();
  });

  it("offers every act with its price", async () => {
    const { user } = setup();
    await addProcedure(user);
    expect(
      screen.getByRole("option", { name: "Scaling - $80" })
    ).toBeInTheDocument();
    expect(
      screen.getByRole("option", { name: "Filling - $120.5" })
    ).toBeInTheDocument();
  });

  it("asks for an act in each procedure", async () => {
    const { user, onSubmit } = setup();
    await addProcedure(user);
    await fillRest(user);
    await submit(user);
    expect(await screen.findByText("Medical act is required")).toBeInTheDocument();
    expect(onSubmit).not.toHaveBeenCalled();
  });

  it("asks for at least one procedure", async () => {
    const { user, onSubmit } = setup();
    await fillRest(user);
    await submit(user);
    expect(
      await screen.findByText("Add at least one medical procedure")
    ).toBeInTheDocument();
    expect(onSubmit).not.toHaveBeenCalled();
  });

  it("rejects teeth notation with letters", async () => {
    const { user, onSubmit } = setup();
    await addProcedure(user);
    await chooseAct(user, 1, "Scaling");
    await user.type(screen.getByLabelText("Affected Teeth 1"), "upper left");
    await fillRest(user);
    await submit(user);
    expect(
      await screen.findByText("Use only numbers, spaces, hyphens, and commas")
    ).toBeInTheDocument();
    expect(onSubmit).not.toHaveBeenCalled();
  });
});

describe("AppointmentForm submit", () => {
  it("sends the act id as a string, not as an array", async () => {
    const { user, onSubmit } = setup();
    await addProcedure(user);
    await chooseAct(user, 1, "Scaling");
    await fillRest(user);
    await submit(user);
    await waitFor(() => expect(onSubmit).toHaveBeenCalledOnce());
    const [sent] = onSubmit.mock.calls[0];
    expect(sent.acts).toEqual([{ id: "a1" }]);
    expect(typeof sent.acts[0].id).toBe("string");
  });

  it("sends the teeth when given", async () => {
    const { user, onSubmit } = setup();
    await addProcedure(user);
    await chooseAct(user, 1, "Scaling");
    await user.type(screen.getByLabelText("Affected Teeth 1"), "24, 25-26");
    await fillRest(user);
    await submit(user);
    await waitFor(() => expect(onSubmit).toHaveBeenCalledOnce());
    expect(onSubmit.mock.calls[0][0].acts).toEqual([
      { id: "a1", teeth: "24, 25-26" },
    ]);
  });

  it("sends the total as a number, the status, the notes and a date", async () => {
    const { user, onSubmit } = setup();
    await addProcedure(user);
    await addProcedure(user);
    await chooseAct(user, 1, "Scaling");
    await chooseAct(user, 2, "Filling");
    await fillRest(user);
    await submit(user);
    await waitFor(() => expect(onSubmit).toHaveBeenCalledOnce());
    const [sent] = onSubmit.mock.calls[0];
    expect(sent.confirmedPrice).toBe(200.5);
    expect(sent.paymentStatus).toBe("PENDING");
    expect(sent.notes).toBe("Routine cleaning visit");
    expect(sent.date).toMatch(/^\d{4}-\d{2}-\d{2}$/);
  });

  it("sends an overridden total as a number", async () => {
    const { user, onSubmit } = setup();
    await addProcedure(user);
    await chooseAct(user, 1, "Scaling");
    await fillRest(user);
    await user.clear(total());
    await user.type(total(), "55.5");
    await submit(user);
    await waitFor(() => expect(onSubmit).toHaveBeenCalledOnce());
    expect(onSubmit.mock.calls[0][0].confirmedPrice).toBe(55.5);
  });

  it("sends a total of 0 for a free appointment", async () => {
    const { user, onSubmit } = setup();
    await addProcedure(user);
    await chooseAct(user, 1, "Scaling");
    await user.type(screen.getByLabelText(/Appointment Notes/), "Free checkup visit");
    await setPayment(user, "Free");
    await submit(user);
    await waitFor(() => expect(onSubmit).toHaveBeenCalledOnce());
    expect(onSubmit.mock.calls[0][0].confirmedPrice).toBe(0);
  });

  it("asks for notes of at least ten characters and for a payment status", async () => {
    const { user, onSubmit } = setup();
    await addProcedure(user);
    await chooseAct(user, 1, "Scaling");
    await user.type(screen.getByLabelText(/Appointment Notes/), "short");
    await submit(user);
    expect(
      await screen.findByText("Notes must be at least 10 characters")
    ).toBeInTheDocument();
    expect(screen.getByText("Payment status is required")).toBeInTheDocument();
    expect(onSubmit).not.toHaveBeenCalled();
  });

  it("rejects a date in the past when scheduling", async () => {
    const { user, onSubmit } = setup();
    await addProcedure(user);
    await chooseAct(user, 1, "Scaling");
    await fillRest(user);
    await user.clear(screen.getByLabelText(/Appointment Date/));
    await user.type(screen.getByLabelText(/Appointment Date/), "2001-01-01");
    await submit(user);
    expect(
      await screen.findByText("Appointment date cannot be in the past")
    ).toBeInTheDocument();
    expect(onSubmit).not.toHaveBeenCalled();
  });

  it("disables the button and says Scheduling while loading", () => {
    setup({ loading: true });
    expect(screen.getByRole("button", { name: "Scheduling..." })).toBeDisabled();
  });
});

describe("AppointmentForm editing", () => {
  const stored = makeAppointment({
    date: "2001-02-03T00:00:00.000Z",
    notes: "Previous visit notes",
    confirmedPrice: 70,
    paymentStatus: "PAID",
    acts: [{ _id: "x1", id: "a2", teeth: "11" }],
  }) as never;

  const setupEdit = () => setup({ defaultValues: stored });

  it("shows the stored appointment", () => {
    setupEdit();
    expect(screen.getByLabelText(/Appointment Date/)).toHaveValue("2001-02-03");
    expect(screen.getByLabelText(/Appointment Notes/)).toHaveValue(
      "Previous visit notes"
    );
    expect(screen.getByRole("radio", { name: "Paid" })).toBeChecked();
    expect(screen.getByRole("combobox", { name: "Medical Act 1" })).toHaveValue("a2");
    expect(screen.getByLabelText("Affected Teeth 1")).toHaveValue("11");
    expect(
      screen.getByRole("heading", { name: "Edit Appointment" })
    ).toBeInTheDocument();
  });

  it("keeps the stored total instead of recomputing it", () => {
    setupEdit();
    expect(total()).toHaveValue(70);
  });

  it("saves a change to the notes without complaining about the past date", async () => {
    const { user, onSubmit } = setupEdit();
    await user.type(screen.getByLabelText(/Appointment Notes/), " updated");
    await submit(user, "Update Appointment");
    await waitFor(() => expect(onSubmit).toHaveBeenCalledOnce());
    expect(onSubmit.mock.calls[0][0]).toEqual({
      notes: "Previous visit notes updated",
    });
  });

  it("rejects a new date in the past", async () => {
    const { user, onSubmit } = setupEdit();
    await user.clear(screen.getByLabelText(/Appointment Date/));
    await user.type(screen.getByLabelText(/Appointment Date/), "2001-02-04");
    await submit(user, "Update Appointment");
    expect(
      await screen.findByText("Appointment date cannot be in the past")
    ).toBeInTheDocument();
    expect(onSubmit).not.toHaveBeenCalled();
  });

  it("sends nothing when nothing changed", async () => {
    const { user, onSubmit } = setupEdit();
    await submit(user, "Update Appointment");
    await waitFor(() => expect(onSubmit).toHaveBeenCalledOnce());
    expect(onSubmit.mock.calls[0][0]).toEqual({});
  });

  it("recomputes the total and sends acts and total when the act changes", async () => {
    const { user, onSubmit } = setupEdit();
    await chooseAct(user, 1, "Scaling");
    expect(total()).toHaveValue(80);
    await submit(user, "Update Appointment");
    await waitFor(() => expect(onSubmit).toHaveBeenCalledOnce());
    expect(onSubmit.mock.calls[0][0]).toEqual({
      acts: [{ id: "a1", teeth: "11" }],
      confirmedPrice: 80,
    });
  });

  it("sends only the act id and teeth of each procedure, not database fields", async () => {
    const { user, onSubmit } = setupEdit();
    await user.type(screen.getByLabelText("Affected Teeth 1"), "2");
    await submit(user, "Update Appointment");
    await waitFor(() => expect(onSubmit).toHaveBeenCalledOnce());
    expect(onSubmit.mock.calls[0][0].acts).toEqual([{ id: "a2", teeth: "112" }]);
  });

  it("says Updating while loading", () => {
    setup({ defaultValues: stored, loading: true });
    expect(screen.getByRole("button", { name: "Updating..." })).toBeDisabled();
  });
});

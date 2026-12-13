import type { AppointmentJson } from "@nizar-repo/medical-histories-types";
import {
  APPOINTMENT_STATUS,
  PAYMENT_STATUS,
} from "@nizar-repo/medical-histories-types/enums";
import { screen, waitFor, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import {
  localIso,
  makeAct,
  makeAppointment,
  paged,
  plusMinutes,
} from "testing/fixtures";
import { renderWithProviders } from "testing/render";
import { afterEach, describe, expect, it, vi } from "vitest";

import AppointmentForm from ".";

vi.mock("sdks", async () => (await import("testing/sdkMock")).sdkModule());

const scaling = makeAct({ _id: "a1", name: "Scaling", price: 80 });
const filling = makeAct({ _id: "a2", name: "Filling", price: 120.5 });
const acts = paged([scaling, filling]);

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
    />,
  );
  return { user, onSubmit };
};

const addProcedure = (user: User) =>
  user.click(screen.getByRole("button", { name: "Add medical procedure" }));

const chooseAct = (user: User, n: number, name: string) => {
  const select = screen.getByRole("combobox", { name: `Medical act ${n}` });
  return user.selectOptions(
    select,
    within(select).getByRole("option", { name: new RegExp(`^${name} ·`) }),
  );
};

const total = () => screen.getByLabelText(/Total cost/);

const setPayment = (user: User, name: string) =>
  user.click(screen.getByRole("radio", { name }));

const fillRest = async (user: User) => {
  await user.type(
    screen.getByLabelText(/Appointment notes/),
    "Routine cleaning visit",
  );
  await setPayment(user, "Pending");
};

const submit = (user: User, name = "Save appointment") =>
  user.click(screen.getByRole("button", { name }));

const start = () => screen.getByLabelText(/Appointment start/);
const duration = () => screen.getByRole("combobox", { name: /Duration/ });
const status = () => screen.getByRole("combobox", { name: /^Status/ });

const setStart = async (user: User, value: string) => {
  await user.clear(start());
  await user.type(start(), value);
};

const MINUTE = 60 * 1000;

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
    await user.click(
      screen.getByRole("button", { name: "Remove procedure 1" }),
    );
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
    expect(
      await screen.findByText("Cost cannot be negative"),
    ).toBeInTheDocument();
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
    const select = screen.getByRole("combobox", { name: "Medical act 1" });
    expect(select).not.toHaveAttribute("multiple");
    expect(within(select).getAllByRole("option")).toHaveLength(3);
    expect(screen.getByLabelText("Affected teeth 1")).toBeInTheDocument();
  });

  it("offers every act with its price", async () => {
    const { user } = setup();
    await addProcedure(user);
    expect(
      screen.getByRole("option", { name: "Scaling · 80 DT" }),
    ).toBeInTheDocument();
    expect(
      screen.getByRole("option", { name: "Filling · 120.500 DT" }),
    ).toBeInTheDocument();
  });

  it("asks for an act in each procedure", async () => {
    const { user, onSubmit } = setup();
    await addProcedure(user);
    await fillRest(user);
    await submit(user);
    expect(
      await screen.findByText("Medical act is required"),
    ).toBeInTheDocument();
    expect(onSubmit).not.toHaveBeenCalled();
  });

  it("asks for at least one procedure", async () => {
    const { user, onSubmit } = setup();
    await fillRest(user);
    await submit(user);
    expect(
      await screen.findByText("Add at least one medical procedure"),
    ).toBeInTheDocument();
    expect(onSubmit).not.toHaveBeenCalled();
  });

  it("rejects teeth notation with letters", async () => {
    const { user, onSubmit } = setup();
    await addProcedure(user);
    await chooseAct(user, 1, "Scaling");
    await user.type(screen.getByLabelText("Affected teeth 1"), "upper left");
    await fillRest(user);
    await submit(user);
    expect(
      await screen.findByText("Use only numbers, spaces, hyphens, and commas"),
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
    await user.type(screen.getByLabelText("Affected teeth 1"), "24, 25-26");
    await fillRest(user);
    await submit(user);
    await waitFor(() => expect(onSubmit).toHaveBeenCalledOnce());
    expect(onSubmit.mock.calls[0][0].acts).toEqual([
      { id: "a1", teeth: "24, 25-26" },
    ]);
  });

  it("sends the total as a number, the payment status, the notes and the times", async () => {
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
    expect(sent.startsAt).toBeInstanceOf(Date);
    expect(sent.endsAt.getTime() - sent.startsAt.getTime()).toBe(30 * MINUTE);
    expect(sent.status).toBe("BOOKED");
    expect(sent).not.toHaveProperty("date");
    expect(sent).not.toHaveProperty("duration");
  });

  it("sends the start that was typed, as local time", async () => {
    const { user, onSubmit } = setup();
    await addProcedure(user);
    await chooseAct(user, 1, "Scaling");
    await fillRest(user);
    await setStart(user, "2999-05-06T14:15");
    await submit(user);
    await waitFor(() => expect(onSubmit).toHaveBeenCalledOnce());
    const [sent] = onSubmit.mock.calls[0];
    expect(sent.startsAt).toEqual(new Date(2999, 4, 6, 14, 15));
    expect(sent.endsAt).toEqual(new Date(2999, 4, 6, 14, 45));
  });

  it("ends the appointment after the chosen duration", async () => {
    const { user, onSubmit } = setup();
    await addProcedure(user);
    await chooseAct(user, 1, "Scaling");
    await fillRest(user);
    await user.selectOptions(duration(), "90");
    await submit(user);
    await waitFor(() => expect(onSubmit).toHaveBeenCalledOnce());
    const [sent] = onSubmit.mock.calls[0];
    expect(sent.endsAt.getTime() - sent.startsAt.getTime()).toBe(90 * MINUTE);
  });

  it("sends the chosen status", async () => {
    const { user, onSubmit } = setup();
    await addProcedure(user);
    await chooseAct(user, 1, "Scaling");
    await fillRest(user);
    await user.selectOptions(status(), "Cancelled");
    await submit(user);
    await waitFor(() => expect(onSubmit).toHaveBeenCalledOnce());
    expect(onSubmit.mock.calls[0][0].status).toBe("CANCELLED");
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
    await user.type(
      screen.getByLabelText(/Appointment notes/),
      "Free checkup visit",
    );
    await setPayment(user, "Free");
    await submit(user);
    await waitFor(() => expect(onSubmit).toHaveBeenCalledOnce());
    expect(onSubmit.mock.calls[0][0].confirmedPrice).toBe(0);
  });

  it("asks for notes of at least ten characters and for a payment status", async () => {
    const { user, onSubmit } = setup();
    await addProcedure(user);
    await chooseAct(user, 1, "Scaling");
    await user.type(screen.getByLabelText(/Appointment notes/), "short");
    await submit(user);
    expect(
      await screen.findByText("Notes must be at least 10 characters"),
    ).toBeInTheDocument();
    expect(screen.getByText("Payment status is required")).toBeInTheDocument();
    expect(onSubmit).not.toHaveBeenCalled();
  });

  it("rejects a date in the past when scheduling", async () => {
    const { user, onSubmit } = setup();
    await addProcedure(user);
    await chooseAct(user, 1, "Scaling");
    await fillRest(user);
    await setStart(user, "2001-01-01T10:00");
    await submit(user);
    expect(
      await screen.findByText("Appointment date cannot be in the past"),
    ).toBeInTheDocument();
    expect(onSubmit).not.toHaveBeenCalled();
  });

  it("marks the button busy and says Scheduling while loading", () => {
    setup({ loading: true });
    expect(
      screen.getByRole("button", { name: "Scheduling..." }),
    ).toHaveAttribute("aria-busy", "true");
  });
});

describe("AppointmentForm start, duration and status", () => {
  it("starts on a quarter of an hour that is not in the past", () => {
    setup();
    const value = (start() as HTMLInputElement).value;
    expect(value).toMatch(/^\d{4}-\d{2}-\d{2}T\d{2}:(00|15|30|45)$/);
    expect(new Date(value).getTime()).toBeGreaterThan(Date.now() - MINUTE);
  });

  it("offers durations from 15 minutes to 2 hours, 30 minutes by default", () => {
    setup();
    expect(
      within(duration())
        .getAllByRole("option")
        .map((option) => option.textContent),
    ).toEqual([
      "15 minutes",
      "30 minutes",
      "45 minutes",
      "1 hour",
      "1 hour 30 minutes",
      "2 hours",
    ]);
    expect(duration()).toHaveValue("30");
  });

  it("offers every status, Booked by default", () => {
    setup();
    expect(
      within(status())
        .getAllByRole("option")
        .map((option) => option.textContent),
    ).toEqual(["Booked", "Cancelled", "Completed", "No-show"]);
    expect(status()).toHaveValue("BOOKED");
  });

  it("asks for the start", async () => {
    const { user, onSubmit } = setup();
    await addProcedure(user);
    await chooseAct(user, 1, "Scaling");
    await fillRest(user);
    await user.clear(start());
    await submit(user);
    expect(
      await screen.findByText("Appointment start is required"),
    ).toBeInTheDocument();
    expect(onSubmit).not.toHaveBeenCalled();
  });
});

describe("AppointmentForm editing", () => {
  const startsAt = localIso(2001, 2, 3, 9, 0);
  const stored = makeAppointment({
    startsAt,
    endsAt: plusMinutes(startsAt, 45),
    status: APPOINTMENT_STATUS.COMPLETED,
    notes: "Previous visit notes",
    confirmedPrice: 70,
    paymentStatus: PAYMENT_STATUS.PAID,
    acts: [{ id: "a2", teeth: "11" }],
  });

  const setupEdit = (over: Partial<AppointmentJson> = {}) =>
    setup({ defaultValues: { ...stored, ...over } });

  it("shows the stored appointment", () => {
    setupEdit();
    expect(start()).toHaveValue("2001-02-03T09:00");
    expect(duration()).toHaveValue("45");
    expect(status()).toHaveValue("COMPLETED");
    expect(screen.getByLabelText(/Appointment notes/)).toHaveValue(
      "Previous visit notes",
    );
    expect(screen.getByRole("radio", { name: "Paid" })).toBeChecked();
    expect(screen.getByRole("combobox", { name: "Medical act 1" })).toHaveValue(
      "a2",
    );
    expect(screen.getByLabelText("Affected teeth 1")).toHaveValue("11");
  });

  it("keeps the stored total instead of recomputing it", () => {
    setupEdit();
    expect(total()).toHaveValue(70);
  });

  it("saves a change to the notes without complaining about the past date", async () => {
    const { user, onSubmit } = setupEdit();
    await user.type(screen.getByLabelText(/Appointment notes/), " updated");
    await submit(user, "Save appointment");
    await waitFor(() => expect(onSubmit).toHaveBeenCalledOnce());
    expect(onSubmit.mock.calls[0][0]).toEqual({
      notes: "Previous visit notes updated",
    });
  });

  it("rejects a new date in the past", async () => {
    const { user, onSubmit } = setupEdit();
    await setStart(user, "2001-02-04T09:00");
    await submit(user, "Save appointment");
    expect(
      await screen.findByText("Appointment date cannot be in the past"),
    ).toBeInTheDocument();
    expect(onSubmit).not.toHaveBeenCalled();
  });

  it("sends nothing when nothing changed", async () => {
    const { user, onSubmit } = setupEdit();
    await submit(user, "Save appointment");
    await waitFor(() => expect(onSubmit).toHaveBeenCalledOnce());
    expect(onSubmit.mock.calls[0][0]).toEqual({});
  });

  it("recomputes the total and sends acts and total when the act changes", async () => {
    const { user, onSubmit } = setupEdit();
    await chooseAct(user, 1, "Scaling");
    expect(total()).toHaveValue(80);
    await submit(user, "Save appointment");
    await waitFor(() => expect(onSubmit).toHaveBeenCalledOnce());
    expect(onSubmit.mock.calls[0][0]).toEqual({
      acts: [{ id: "a1", teeth: "11" }],
      confirmedPrice: 80,
    });
  });

  it("sends only the act id and teeth of each procedure, not database fields", async () => {
    const { user, onSubmit } = setupEdit();
    await user.type(screen.getByLabelText("Affected teeth 1"), "2");
    await submit(user, "Save appointment");
    await waitFor(() => expect(onSubmit).toHaveBeenCalledOnce());
    expect(onSubmit.mock.calls[0][0].acts).toEqual([
      { id: "a2", teeth: "112" },
    ]);
  });

  it("sends both times, keeping the duration, when only the start changes", async () => {
    const { user, onSubmit } = setupEdit();
    await setStart(user, "2999-01-01T10:00");
    await submit(user, "Save appointment");
    await waitFor(() => expect(onSubmit).toHaveBeenCalledOnce());
    expect(onSubmit.mock.calls[0][0]).toEqual({
      startsAt: new Date(2999, 0, 1, 10, 0),
      endsAt: new Date(2999, 0, 1, 10, 45),
    });
  });

  it("sends both times when only the duration changes", async () => {
    const { user, onSubmit } = setupEdit();
    await user.selectOptions(duration(), "60");
    await submit(user, "Save appointment");
    await waitFor(() => expect(onSubmit).toHaveBeenCalledOnce());
    expect(onSubmit.mock.calls[0][0]).toEqual({
      startsAt: new Date(startsAt),
      endsAt: new Date(plusMinutes(startsAt, 60)),
    });
  });

  it("sends only the status when only the status changes", async () => {
    const { user, onSubmit } = setupEdit();
    await user.selectOptions(status(), "No-show");
    await submit(user, "Save appointment");
    await waitFor(() => expect(onSubmit).toHaveBeenCalledOnce());
    expect(onSubmit.mock.calls[0][0]).toEqual({ status: "NO_SHOW" });
  });

  it("keeps a stored duration that is not one of the choices", () => {
    setupEdit({ endsAt: plusMinutes(startsAt, 50) });
    expect(duration()).toHaveValue("50");
    expect(
      within(duration()).getByRole("option", { name: "50 minutes" }),
    ).toBeInTheDocument();
  });

  it("marks the button busy and says Updating while loading", () => {
    setup({ defaultValues: stored, loading: true });
    expect(screen.getByRole("button", { name: "Updating..." })).toHaveAttribute("aria-busy", "true");
  });
});

describe("AppointmentForm proposed start (from the Calendar)", () => {
  it("starts at the given instant, shown in local time, and sends it", async () => {
    const given = new Date(2999, 4, 6, 14, 30);
    const { user, onSubmit } = setup({ initialStart: given.toISOString() });

    expect(start()).toHaveValue("2999-05-06T14:30");
    await addProcedure(user);
    await chooseAct(user, 1, "Scaling");
    await fillRest(user);
    await submit(user);

    await waitFor(() => expect(onSubmit).toHaveBeenCalledTimes(1));
    expect(onSubmit.mock.calls[0][0].startsAt).toEqual(given);
  });

  it("ignores a start that is not a date", () => {
    setup({ initialStart: "not-a-date" });
    expect(start()).not.toHaveValue("");
    expect(String((start() as HTMLInputElement).value)).toMatch(
      /^\d{4}-\d{2}-\d{2}T\d{2}:(00|15|30|45)$/,
    );
  });

  it("still refuses a day in the past", async () => {
    const { user, onSubmit } = setup({
      initialStart: new Date(2001, 0, 1, 10, 0).toISOString(),
    });
    await addProcedure(user);
    await chooseAct(user, 1, "Scaling");
    await fillRest(user);
    await submit(user);

    expect(
      await screen.findByText("Appointment date cannot be in the past"),
    ).toBeInTheDocument();
    expect(onSubmit).not.toHaveBeenCalled();
  });
});

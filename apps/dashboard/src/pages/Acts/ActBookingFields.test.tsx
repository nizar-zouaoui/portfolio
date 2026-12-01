import { screen, waitFor } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import Api from "sdks";
import { makeAct, paged } from "testing/fixtures";
import { renderRoutes } from "testing/render";
import { afterEach, describe, expect, it, vi } from "vitest";

import actRoutes from ".";
import {
  actFieldErrors,
  DURATION_HELP,
  formatDuration,
  isDuration,
  toActBody,
} from "./Forms/ActForm/actFields";

vi.mock("sdks", async () => (await import("testing/sdkMock")).sdkModule());

const addAct = vi.mocked(Api.medicalHistoriesSDK.addAct);
const updateAct = vi.mocked(Api.medicalHistoriesSDK.updateAct);
const getActById = vi.mocked(Api.medicalHistoriesSDK.getActById);

const DESCRIPTION = "Removal of plaque and tartar from all the teeth.";

const open = (path: string) => {
  vi.mocked(Api.medicalHistoriesSDK.getActsPaginated).mockResolvedValue(
    paged([]) as never,
  );
  return renderRoutes(
    [
      { path: "/acts", children: actRoutes },
      { path: "/", element: <p>home</p> },
    ],
    { route: path },
  );
};

type User = ReturnType<typeof userEvent.setup>;
const type = async (user: User, label: RegExp, text: string) => {
  // Pasted, not typed key by key: the form re-renders on every key.
  await user.clear(screen.getByLabelText(label));
  if (text) {
    await user.click(screen.getByLabelText(label));
    await user.paste(text);
  }
};
const fillValid = async (user: User) => {
  await type(user, /Procedure Name/, "Root canal");
  await type(user, /Procedure Description/, DESCRIPTION);
  await type(user, /Procedure Cost/, "120");
};

const axiosError = (status: number, data: unknown) =>
  Object.assign(new Error(`Request failed with status code ${status}`), {
    isAxiosError: true,
    response: { status, data },
  });

afterEach(() => vi.clearAllMocks());

describe("act form: duration and Bookable online", () => {
  it("starts a new act with no duration, a required field in steps of 5 that says what it does", async () => {
    open("/acts/add");

    const duration = screen.getByLabelText(/Duration \(minutes\)/);
    expect(duration).toHaveValue(null);
    expect(duration).toHaveAttribute("step", "5");
    expect(duration).toHaveAttribute("min", "5");
    expect(duration).toHaveAttribute("max", "480");
    expect(duration).toHaveAttribute("aria-required", "true");
    expect(screen.getByText(DURATION_HELP)).toBeInTheDocument();
    expect(DURATION_HELP).toBe(
      "How long an appointment for this act lasts, and the step between the times patients are offered (5 to 480 minutes, in steps of 5).",
    );
    expect(
      screen.getByRole("switch", { name: "Bookable online" }),
    ).not.toBeChecked();
  });

  it("refuses to create an act without a duration, with a clear message, and calls no API", async () => {
    const user = userEvent.setup();
    open("/acts/add");

    await fillValid(user);
    await user.click(screen.getByRole("button", { name: "Create Act" }));

    expect(await screen.findByText("Duration is required")).toBeInTheDocument();
    expect(addAct).not.toHaveBeenCalled();
  });

  it("sends the duration, and leaves Bookable online to the API's default when untouched", async () => {
    addAct.mockResolvedValue("OK" as never);
    const user = userEvent.setup();
    open("/acts/add");

    await fillValid(user);
    await type(user, /Duration \(minutes\)/, "30");
    await user.click(screen.getByRole("button", { name: "Create Act" }));

    await waitFor(() => expect(addAct).toHaveBeenCalledOnce());
    expect(addAct.mock.calls[0][0].body).toMatchObject({ durationMinutes: 30 });
    expect(addAct.mock.calls[0][0].body).not.toHaveProperty("bookableOnline");
  });

  it("sends a chosen duration as a number and the switch as a boolean", async () => {
    addAct.mockResolvedValue("OK" as never);
    const user = userEvent.setup();
    open("/acts/add");

    await fillValid(user);
    await type(user, /Duration \(minutes\)/, "45");
    await user.click(screen.getByRole("switch", { name: "Bookable online" }));
    await user.click(screen.getByRole("button", { name: "Create Act" }));

    await waitFor(() => expect(addAct).toHaveBeenCalledOnce());
    expect(addAct.mock.calls[0][0].body).toMatchObject({
      durationMinutes: 45,
      bookableOnline: true,
    });
  });

  it.each(["4", "481", "30.5", "32"])(
    "refuses a duration of %s without calling the API",
    async (value) => {
      const user = userEvent.setup();
      open("/acts/add");

      await fillValid(user);
      await type(user, /Duration \(minutes\)/, value);
      await user.click(screen.getByRole("button", { name: "Create Act" }));

      expect(
        await screen.findByText(
          "Duration must be a whole number of minutes from 5 to 480, in steps of 5",
        ),
      ).toBeInTheDocument();
      expect(addAct).not.toHaveBeenCalled();
    },
  );

  it("shows the stored values when editing and sends only what changed", async () => {
    const act = makeAct({ durationMinutes: 60, bookableOnline: true });
    getActById.mockResolvedValue(act as never);
    updateAct.mockResolvedValue("OK" as never);
    const user = userEvent.setup();
    open(`/acts/edit/${act._id}`);

    expect(await screen.findByLabelText(/Duration \(minutes\)/)).toHaveValue(
      60,
    );
    expect(
      screen.getByRole("switch", { name: "Bookable online" }),
    ).toBeChecked();
    await user.click(screen.getByRole("switch", { name: "Bookable online" }));
    await user.click(screen.getByRole("button", { name: "Update Act" }));

    await waitFor(() =>
      expect(updateAct).toHaveBeenCalledWith({
        params: { id: act._id },
        body: { bookableOnline: false },
      }),
    );
  });

  it("shows the API's validation error on its field", async () => {
    addAct.mockRejectedValue(
      axiosError(422, {
        message: "Validation failed",
        fields: [{ path: "durationMinutes", msg: "Duration from the API" }],
      }),
    );
    const user = userEvent.setup();
    open("/acts/add");

    await fillValid(user);
    await type(user, /Duration \(minutes\)/, "45");
    await user.click(screen.getByRole("button", { name: "Create Act" }));

    expect(
      await screen.findAllByText("Duration from the API"),
    ).not.toHaveLength(0);
  });
});

describe("act field helpers", () => {
  it("isDuration accepts whole minutes from 5 to 480 in steps of 5", () => {
    expect(["5", "480", 30, " 45 "].map(isDuration)).toEqual([
      true,
      true,
      true,
      true,
    ]);
    expect(
      ["4", "481", "30.5", "32", "", "abc", undefined].map(isDuration),
    ).toEqual([false, false, false, false, false, false, false]);
  });

  it("formatDuration reads as minutes and hours", () => {
    expect([5, 45, 60, 90, 480].map(formatDuration)).toEqual([
      "5 min",
      "45 min",
      "1 h",
      "1 h 30 min",
      "8 h",
    ]);
  });

  it("toActBody turns the duration into a number and leaves the rest", () => {
    expect(toActBody({ name: "A", durationMinutes: "45" })).toEqual({
      name: "A",
      durationMinutes: 45,
    });
    expect(toActBody({ name: "A" })).toEqual({ name: "A" });
  });

  it("actFieldErrors keeps only the act's fields", () => {
    expect(
      actFieldErrors(
        axiosError(422, {
          fields: [
            { path: "durationMinutes", msg: "a" },
            { path: "practiceId", msg: "b" },
          ],
        }),
      ),
    ).toEqual([{ name: "durationMinutes", message: "a" }]);
  });
});

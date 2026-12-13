import type {
  AvailabilityExceptionJson,
  IAvailabilityRule,
  IBookingSettings,
} from "@nizar-repo/medical-histories-types";
import { screen, waitFor, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { answerConfirms } from "testing/confirm";
import { makeAvailabilityException } from "testing/fixtures";
import { renderRoutes } from "testing/render";
import { sdkMock } from "testing/sdkMock";
import { makeClaims } from "testing/token";
import { afterEach, describe, expect, it, vi } from "vitest";

import {
  availabilityLinks,
  bookingSettingsRoutes,
  workingHoursRoutes,
} from ".";
import {
  apiRangeErrors,
  checkWeek,
  dayTimes,
  nextRange,
  ONLINE_BOOKING_EXPLANATION,
  ONLINE_BOOKING_WHERE,
  timeChoices,
  timeZoneGroups,
  toRules,
  toSettingsBody,
  toSettingsFormValues,
  toWeekForm,
} from "./availabilityOptions";

vi.mock("sdks", async () => (await import("testing/sdkMock")).sdkModule());

const sdk = sdkMock.medicalHistoriesSDK;

const PRACTICE_ID = "000000000000000000000001";
const access = (...entries: [string, string][]) =>
  entries.map(([resource, accessPrivilege]) => ({ resource, accessPrivilege }));
const tokens = {
  doctor: makeClaims({
    userId: "u2",
    practiceId: PRACTICE_ID,
    role: {
      name: "DOCTOR",
      accessResources: access(
        ["PATIENTS", "READ_ALL"],
        ["AVAILABILITY", "READ"],
        ["AVAILABILITY", "WRITE"],
      ),
    },
  }),
  reader: makeClaims({
    userId: "u4",
    practiceId: PRACTICE_ID,
    role: {
      name: "READER",
      accessResources: access(
        ["PATIENTS", "READ_ALL"],
        ["AVAILABILITY", "READ"],
      ),
    },
  }),
  noAvailability: makeClaims({
    userId: "u5",
    practiceId: PRACTICE_ID,
    role: { name: "DOCTOR", accessResources: access(["PATIENTS", "READ_ALL"]) },
  }),
  withoutPractice: makeClaims({
    userId: "u6",
    role: {
      name: "DOCTOR",
      accessResources: access(
        ["AVAILABILITY", "READ"],
        ["AVAILABILITY", "WRITE"],
      ),
    },
  }),
};

const settings = (over: Partial<IBookingSettings> = {}): IBookingSettings => ({
  timezone: "Africa/Tunis",
  horizonDays: 60,
  minNoticeMinutes: 120,
  cancellationDeadlineHours: 24,
  onlineBookingEnabled: false,
  practiceSuspended: false,
  ...over,
});

const axiosError = (status: number, data: unknown) =>
  Object.assign(new Error(`Request failed with status code ${status}`), {
    isAxiosError: true,
    response: { status, data },
  });

const openHours = (token = tokens.doctor) =>
  renderRoutes([{ path: "/working-hours", children: workingHoursRoutes }], {
    route: "/working-hours",
    auth: { claims: token },
  });
const openSettings = (token = tokens.doctor) =>
  renderRoutes(
    [{ path: "/booking-settings", children: bookingSettingsRoutes }],
    {
      route: "/booking-settings",
      auth: { claims: token },
    },
  );

const loadHours = ({
  rules = [{ weekday: 1, startTime: "08:00", endTime: "12:00" }],
  exceptions = [],
}: { rules?: IAvailabilityRule[]; exceptions?: AvailabilityExceptionJson[] } = {}) => {
  sdk.getBookingSettings.mockResolvedValue(settings());
  sdk.getMyAvailability.mockResolvedValue({ rules });
  sdk.getMyAvailabilityExceptions.mockResolvedValue(exceptions);
};

afterEach(() => {
  vi.clearAllMocks();
  vi.restoreAllMocks();
});

describe("Working hours page: the week", () => {
  it("shows each weekday's ranges, closed days and the practice's time zone", async () => {
    loadHours();

    openHours();

    expect(
      await screen.findByRole("heading", { name: "Working hours", level: 1 }),
    ).toBeInTheDocument();
    expect(
      screen.getByText(
        "When patients can be booked, and the days your practice is closed.",
      ),
    ).toBeInTheDocument();
    const monday = await screen.findByRole("group", { name: "Monday" });
    // The loaded hours reach the week one render after the page appears
    // (every day reads "Closed" until then), so wait for the first range.
    expect(
      await within(monday).findByRole("textbox", {
        name: "Monday, range 1, start",
      }),
    ).toHaveValue("08:00");
    expect(
      within(monday).getByRole("textbox", { name: "Monday, range 1, end" }),
    ).toHaveValue("12:00");
    expect(
      within(screen.getByRole("group", { name: "Sunday" })).getByText("Closed"),
    ).toBeInTheDocument();
    expect(
      screen.getByText(
        "Times are in the practice's time zone (Africa/Tunis). Saving replaces your whole week.",
      ),
    ).toBeInTheDocument();
    expect(screen.getByText("No closed days.")).toBeInTheDocument();
    expect(screen.getAllByRole("link", { name: "Cancel" })[0]).toHaveAttribute(
      "href",
      "/",
    );
  });

  it("shows and keeps a stored time that is not on a 15-minute step", async () => {
    loadHours({
      rules: [{ weekday: 1, startTime: "08:05", endTime: "12:35" }],
    });
    sdk.saveMyAvailability.mockImplementation(
      async ({ body }) => body,
    );
    const user = userEvent.setup();
    openHours();

    expect(
      await screen.findByRole("textbox", { name: "Monday, range 1, start" }),
    ).toHaveValue("08:05");
    expect(
      screen.getByRole("textbox", { name: "Monday, range 1, end" }),
    ).toHaveValue("12:35");
    await user.click(
      screen.getByRole("button", { name: "Save working hours" }),
    );

    await waitFor(() =>
      expect(sdk.saveMyAvailability).toHaveBeenCalledWith({
        body: { rules: [{ weekday: 1, startTime: "08:05", endTime: "12:35" }] },
      }),
    );
  });

  it("adds a range, changes it and saves the whole week", async () => {
    loadHours();
    sdk.saveMyAvailability.mockImplementation(
      async ({ body }) => body,
    );
    const user = userEvent.setup();
    openHours();

    await user.click(
      await screen.findByRole("button", { name: "Add a range on Tuesday" }),
    );
    const end = screen.getByRole("textbox", { name: "Tuesday, range 1, end" });
    await user.clear(end);
    await user.type(end, "13:30");
    await user.click(
      screen.getByRole("button", { name: "Add a range on Monday" }),
    );
    await user.click(
      screen.getByRole("button", { name: "Save working hours" }),
    );

    await waitFor(() => expect(sdk.saveMyAvailability).toHaveBeenCalledOnce());
    expect(sdk.saveMyAvailability.mock.calls[0][0].body).toEqual({
      rules: [
        { weekday: 1, startTime: "08:00", endTime: "12:00" },
        { weekday: 1, startTime: "13:00", endTime: "15:00" },
        { weekday: 2, startTime: "09:00", endTime: "13:30" },
      ],
    });
    expect(await screen.findByText("Working hours saved")).toBeInTheDocument();
  });

  it("removes a range and saves an empty week", async () => {
    loadHours();
    sdk.saveMyAvailability.mockResolvedValue({ rules: [] });
    const user = userEvent.setup();
    openHours();

    await user.click(
      await screen.findByRole("button", {
        name: "Remove 08:00 to 12:00 on Monday",
      }),
    );
    await user.click(
      screen.getByRole("button", { name: "Save working hours" }),
    );

    await waitFor(() =>
      expect(sdk.saveMyAvailability).toHaveBeenCalledWith({
        body: { rules: [] },
      }),
    );
  });

  it("refuses wrong ranges, each under its range, without calling the API", async () => {
    loadHours({
      rules: [
        { weekday: 1, startTime: "08:00", endTime: "12:00" },
        { weekday: 1, startTime: "14:00", endTime: "16:00" },
        { weekday: 2, startTime: "09:00", endTime: "17:00" },
        { weekday: 3, startTime: "09:00", endTime: "17:00" },
        { weekday: 4, startTime: "09:00", endTime: "17:00" },
      ],
    });
    const user = userEvent.setup();
    openHours();

    const type = async (name: string, value: string) => {
      const box = screen.getByRole("textbox", { name });
      await user.clear(box);
      if (value) await user.type(box, value);
    };
    await screen.findByRole("textbox", { name: "Monday, range 1, end" });
    await type("Monday, range 1, end", "07:00");
    await type("Tuesday, range 1, end", "");
    await type("Wednesday, range 1, start", "09:03");
    await type("Thursday, range 1, end", "08:00");
    await user.click(
      screen.getByRole("button", { name: "Save working hours" }),
    );

    expect(
      await within(screen.getByRole("group", { name: "Monday" })).findByText(
        "The end must be after the start",
      ),
    ).toBeInTheDocument();
    expect(
      within(screen.getByRole("group", { name: "Tuesday" })).getByText(
        "Choose a start and an end",
      ),
    ).toBeInTheDocument();
    expect(
      within(screen.getByRole("group", { name: "Wednesday" })).getByText(
        "Times must be on 5-minute clock times",
      ),
    ).toBeInTheDocument();
    // The box that is wrong is marked, the other is not.
    expect(
      screen.getByRole("textbox", { name: "Monday, range 1, end" }),
    ).toHaveAttribute("aria-invalid", "true");
    expect(
      screen.getByRole("textbox", { name: "Monday, range 1, start" }),
    ).not.toHaveAttribute("aria-invalid");
    expect(
      screen.getByRole("textbox", { name: "Wednesday, range 1, start" }),
    ).toHaveAttribute("aria-invalid", "true");
    expect(sdk.saveMyAvailability).not.toHaveBeenCalled();
  });

  it("refuses overlapping ranges", async () => {
    loadHours({
      rules: [
        { weekday: 1, startTime: "08:00", endTime: "12:00" },
        { weekday: 1, startTime: "14:00", endTime: "16:00" },
      ],
    });
    const user = userEvent.setup();
    openHours();

    const start = await screen.findByRole("textbox", {
      name: "Monday, range 2, start",
    });
    await user.clear(start);
    await user.type(start, "12:00");
    await user.click(
      screen.getByRole("button", { name: "Save working hours" }),
    );

    expect(
      (
        await screen.findAllByText(
          "Ranges of one day must not overlap or touch; join them into one range",
        )
      ).length,
    ).toBeGreaterThan(0);
    expect(sdk.saveMyAvailability).not.toHaveBeenCalled();
  });

  it("shows the API's error on the range it names", async () => {
    loadHours({
      rules: [
        { weekday: 1, startTime: "08:00", endTime: "12:00" },
        { weekday: 3, startTime: "09:00", endTime: "10:00" },
      ],
    });
    sdk.saveMyAvailability.mockRejectedValue(
      axiosError(422, {
        message: "Validation failed",
        fields: [
          {
            path: "rules[1].startTime",
            msg: "Times must be on 5-minute clock times (for example 09:00, 09:05, 09:10)",
          },
        ],
      }),
    );
    const user = userEvent.setup();
    openHours();

    await user.click(
      await screen.findByRole("button", { name: "Save working hours" }),
    );

    const wednesday = screen.getByRole("group", { name: "Wednesday" });
    expect(
      await within(wednesday).findByText(
        "Times must be on 5-minute clock times (for example 09:00, 09:05, 09:10)",
      ),
    ).toBeInTheDocument();
  });

  it("is read-only without WRITE on AVAILABILITY", async () => {
    loadHours();

    openHours(tokens.reader);

    expect(
      await screen.findByRole("textbox", { name: "Monday, range 1, start" }),
    ).toBeDisabled();
    expect(
      screen.queryByRole("button", { name: "Save working hours" }),
    ).not.toBeInTheDocument();
    expect(
      screen.queryByRole("button", { name: /Add a range/ }),
    ).not.toBeInTheDocument();
    expect(
      screen.queryByRole("button", { name: /^Remove/ }),
    ).not.toBeInTheDocument();
    expect(
      screen.queryByRole("button", { name: "Add closed period" }),
    ).not.toBeInTheDocument();
  });

  it("tells an account without a practice and asks nothing", async () => {
    openHours(tokens.withoutPractice);

    expect(
      await screen.findByRole("heading", { name: "No practice" }),
    ).toBeInTheDocument();
    expect(sdk.getMyAvailability).not.toHaveBeenCalled();
    expect(sdk.getBookingSettings).not.toHaveBeenCalled();
  });

  it("is closed without READ on AVAILABILITY", async () => {
    openHours(tokens.noAvailability);

    expect(
      await screen.findByRole("heading", { name: "No access" }),
    ).toBeInTheDocument();
    expect(sdk.getMyAvailability).not.toHaveBeenCalled();
  });

  it("says so when the hours cannot be loaded", async () => {
    sdk.getBookingSettings.mockResolvedValue(settings());
    sdk.getMyAvailability.mockRejectedValue(
      axiosError(500, { message: "boom" }),
    );
    sdk.getMyAvailabilityExceptions.mockResolvedValue([]);

    openHours();

    expect(
      await screen.findByText("Your working hours could not be loaded."),
    ).toBeInTheDocument();

    sdk.getMyAvailability.mockResolvedValue({ rules: [] });
    await userEvent.setup().click(
      screen.getByRole("button", { name: "Try again" }),
    );
    expect(
      await screen.findByRole("button", { name: "Save working hours" }),
    ).toBeInTheDocument();
  });
});

describe("Working hours page: closed days", () => {
  const closed = [
    makeAvailabilityException({
      _id: "e1",
      fromDate: "2027-01-04",
      toDate: "2027-01-08",
      reason: "Conference",
    }),
    makeAvailabilityException({
      _id: "e2",
      fromDate: "2027-02-01",
      toDate: "2027-02-01",
    }),
  ];

  it("lists the closed periods with their reason", async () => {
    loadHours({ exceptions: closed });

    openHours();

    const list = await screen.findByRole("list", { name: "Closed days" });
    expect(
      within(list).getByText("Mon 4 Jan 2027 to Fri 8 Jan 2027"),
    ).toBeInTheDocument();
    expect(within(list).getByText("Conference")).toBeInTheDocument();
    expect(within(list).getByText("Mon 1 Feb 2027")).toBeInTheDocument();
  });

  it("adds a closed period with a reason", async () => {
    loadHours();
    sdk.addAvailabilityException.mockResolvedValue(
      makeAvailabilityException({ _id: "e3" }),
    );
    const user = userEvent.setup();
    openHours();

    await user.type(await screen.findByLabelText("First day"), "2027-03-01");
    await user.type(screen.getByLabelText("Last day"), "2027-03-02");
    await user.type(screen.getByLabelText(/^Reason/), " Holiday ");
    await user.click(screen.getByRole("button", { name: "Add closed period" }));

    await waitFor(() =>
      expect(sdk.addAvailabilityException).toHaveBeenCalledWith({
        body: {
          fromDate: "2027-03-01",
          toDate: "2027-03-02",
          reason: "Holiday",
        },
      }),
    );
    expect(await screen.findByText("Closed period added")).toBeInTheDocument();
  });

  it("refuses a last day before the first without calling the API", async () => {
    loadHours();
    const user = userEvent.setup();
    openHours();

    await user.type(await screen.findByLabelText("First day"), "2027-03-02");
    await user.type(screen.getByLabelText("Last day"), "2027-03-01");
    await user.click(screen.getByRole("button", { name: "Add closed period" }));

    expect(
      await screen.findByText("The last day must not be before the first day"),
    ).toBeInTheDocument();
    expect(sdk.addAvailabilityException).not.toHaveBeenCalled();
  });

  it("shows the API's error on its field", async () => {
    loadHours();
    sdk.addAvailabilityException.mockRejectedValue(
      axiosError(422, {
        message: "Validation failed",
        fields: [
          { path: "toDate", msg: "A closed period covers at most 366 days" },
        ],
      }),
    );
    const user = userEvent.setup();
    openHours();

    await user.type(await screen.findByLabelText("First day"), "2027-01-01");
    await user.type(screen.getByLabelText("Last day"), "2028-06-01");
    await user.click(screen.getByRole("button", { name: "Add closed period" }));

    expect(
      await screen.findByText("A closed period covers at most 366 days"),
    ).toBeInTheDocument();
  });

  it("removes a closed period after confirmation, and not without it", async () => {
    loadHours({ exceptions: closed });
    sdk.deleteAvailabilityException.mockResolvedValue("OK");
    const confirm = answerConfirms(false, true);
    const user = userEvent.setup();
    openHours();

    const remove = await screen.findByRole("button", {
      name: "Remove the closed period Mon 1 Feb 2027",
    });
    await user.click(remove);
    expect(sdk.deleteAvailabilityException).not.toHaveBeenCalled();
    await user.click(remove);

    expect(confirm).toHaveBeenLastCalledWith(
      "Remove the closed period Mon 1 Feb 2027? This cannot be undone.",
    );
    await waitFor(() =>
      expect(sdk.deleteAvailabilityException).toHaveBeenCalledWith({
        params: { id: "e2" },
      }),
    );
  });
});

describe("Booking settings page", () => {
  it("shows the settings, a grouped time zone list and what the switch does", async () => {
    sdk.getBookingSettings.mockResolvedValue(settings());

    openSettings();

    const timezone = await screen.findByRole("combobox", { name: "Time zone" });
    expect(timezone).toHaveValue("Africa/Tunis");
    expect(
      within(timezone).getByRole("group", { name: "Africa" }),
    ).toBeInTheDocument();
    expect(
      within(timezone).getByRole("group", { name: "Europe" }),
    ).toBeInTheDocument();
    expect(
      screen.queryByRole("combobox", { name: "Slot length" }),
    ).not.toBeInTheDocument();
    expect(screen.queryByText(/Slot length/)).not.toBeInTheDocument();
    expect(
      screen.getByRole("spinbutton", { name: "How far ahead (days)" }),
    ).toHaveValue(60);
    expect(
      screen.getByRole("spinbutton", { name: "Minimum notice (minutes)" }),
    ).toHaveValue(120);
    expect(
      screen.getByRole("spinbutton", { name: "Cancellation deadline (hours)" }),
    ).toHaveValue(24);
    expect(
      screen.getByRole("switch", { name: "Online booking" }),
    ).not.toBeChecked();
    expect(
      screen.getByText(`${ONLINE_BOOKING_EXPLANATION} ${ONLINE_BOOKING_WHERE}`),
    ).toBeInTheDocument();
    expect(ONLINE_BOOKING_WHERE).toMatch(/Online bookings/);
    expect(
      screen.queryByText(/cannot book online yet/),
    ).not.toBeInTheDocument();
  });

  it("saves every field with numbers and shows a toast", async () => {
    sdk.getBookingSettings.mockResolvedValue(settings());
    sdk.saveBookingSettings.mockImplementation(
      async ({ body }) => ({ ...body, practiceSuspended: false }),
    );
    const user = userEvent.setup();
    openSettings();

    await user.selectOptions(
      await screen.findByRole("combobox", { name: "Time zone" }),
      "Europe/Berlin",
    );
    await user.clear(
      screen.getByRole("spinbutton", { name: "How far ahead (days)" }),
    );
    await user.type(
      screen.getByRole("spinbutton", { name: "How far ahead (days)" }),
      "90",
    );
    await user.click(screen.getByRole("switch", { name: "Online booking" }));
    await user.click(screen.getByRole("button", { name: "Save settings" }));

    await waitFor(() =>
      expect(sdk.saveBookingSettings).toHaveBeenCalledWith({
        body: {
          timezone: "Europe/Berlin",
          horizonDays: 90,
          minNoticeMinutes: 120,
          cancellationDeadlineHours: 24,
          onlineBookingEnabled: true,
        },
      }),
    );
    expect(
      await screen.findByText("Booking settings saved"),
    ).toBeInTheDocument();
  });

  it("refuses a value out of range without calling the API", async () => {
    sdk.getBookingSettings.mockResolvedValue(settings());
    const user = userEvent.setup();
    openSettings();

    await user.clear(
      await screen.findByRole("spinbutton", { name: "How far ahead (days)" }),
    );
    await user.type(
      screen.getByRole("spinbutton", { name: "How far ahead (days)" }),
      "181",
    );
    await user.click(screen.getByRole("button", { name: "Save settings" }));

    expect(
      await screen.findByText(
        "How far ahead must be a whole number from 1 to 180",
      ),
    ).toBeInTheDocument();
    expect(sdk.saveBookingSettings).not.toHaveBeenCalled();
  });

  it("shows the API's refusal on its field", async () => {
    sdk.getBookingSettings.mockResolvedValue(settings());
    const message =
      "How far ahead must be a whole number of days from 1 to 180";
    sdk.saveBookingSettings.mockRejectedValue(
      axiosError(422, {
        message: "Validation failed",
        fields: [{ path: "horizonDays", msg: message }],
      }),
    );
    const user = userEvent.setup();
    openSettings();

    await user.click(
      await screen.findByRole("button", { name: "Save settings" }),
    );

    expect(await screen.findByText(message)).toBeInTheDocument();
  });

  it("tells a suspended practice that online booking stays off", async () => {
    sdk.getBookingSettings.mockResolvedValue(
      settings({ practiceSuspended: true }),
    );

    openSettings();

    // On the page from the start, so not a live message.
    expect(
      await screen.findByText(
        "Your practice is suspended by an administrator: online booking stays off until it is reactivated.",
      ),
    ).toBeInTheDocument();
  });

  it("says the settings could not be loaded and tries again", async () => {
    sdk.getBookingSettings
      .mockRejectedValueOnce(axiosError(500, { message: "boom" }))
      .mockResolvedValue(settings());
    const user = userEvent.setup();
    openSettings();

    expect(
      await screen.findByText("The settings could not be loaded."),
    ).toBeInTheDocument();
    await user.click(screen.getByRole("button", { name: "Try again" }));

    expect(
      await screen.findByRole("button", { name: "Save settings" }),
    ).toBeInTheDocument();
    expect(screen.getByRole("link", { name: "Cancel" })).toHaveAttribute(
      "href",
      "/",
    );
  });

  it("is read-only without WRITE on AVAILABILITY", async () => {
    sdk.getBookingSettings.mockResolvedValue(settings());

    openSettings(tokens.reader);

    expect(
      await screen.findByRole("combobox", { name: "Time zone" }),
    ).toBeDisabled();
    expect(
      screen.getByRole("switch", { name: "Online booking" }),
    ).toBeDisabled();
    expect(
      screen.queryByRole("button", { name: "Save settings" }),
    ).not.toBeInTheDocument();
  });

  it("tells an account without a practice and asks nothing", async () => {
    openSettings(tokens.withoutPractice);

    expect(
      await screen.findByRole("heading", { name: "No practice" }),
    ).toBeInTheDocument();
    expect(sdk.getBookingSettings).not.toHaveBeenCalled();
  });
});

describe("navigation entries", () => {
  it("need READ on AVAILABILITY", () => {
    expect(
      availabilityLinks.map((link) => [
        link.pageName,
        link.path,
        link.requires,
      ]),
    ).toEqual([
      [
        "Working hours",
        "/working-hours",
        { privilege: "READ", resource: "AVAILABILITY" },
      ],
      [
        "Booking settings",
        "/booking-settings",
        { privilege: "READ", resource: "AVAILABILITY" },
      ],
    ]);
  });
});

describe("helpers", () => {
  it("dayTimes counts from midnight, every 15 minutes by default", () => {
    expect(dayTimes()).toHaveLength(96);
    expect(dayTimes().at(-1)).toBe("23:45");
    expect(dayTimes(60)).toHaveLength(24);
  });

  it("timeChoices adds a stored time off the step, in order, once", () => {
    expect(timeChoices("09:00")).toEqual(dayTimes());
    const choices = timeChoices("09:05");
    expect(choices).toHaveLength(97);
    expect(choices.slice(36, 39)).toEqual(["09:00", "09:05", "09:15"]);
  });

  it("toWeekForm and toRules keep the week and where each range came from", () => {
    const week = toWeekForm([
      { weekday: 0, startTime: "10:00", endTime: "11:00" },
      { weekday: 1, startTime: "14:00", endTime: "15:00" },
      { weekday: 1, startTime: "08:00", endTime: "09:00" },
    ]);
    expect(week[1]).toEqual([
      { startTime: "08:00", endTime: "09:00" },
      { startTime: "14:00", endTime: "15:00" },
    ]);
    const { rules, origin } = toRules(week);
    expect(rules.map((rule) => rule.weekday)).toEqual([1, 1, 0]);
    expect(origin).toEqual([
      { weekday: 1, index: 0 },
      { weekday: 1, index: 1 },
      { weekday: 0, index: 0 },
    ]);
    expect(
      apiRangeErrors(
        axiosError(422, { fields: [{ path: "rules[2].endTime", msg: "Bad" }] }),
        origin,
      ),
    ).toEqual({
      "0.0": "Bad",
    });
  });

  it("checkWeek applies the API's rules", () => {
    const week = toWeekForm([
      { weekday: 1, startTime: "09:00", endTime: "10:00" },
      { weekday: 1, startTime: "10:00", endTime: "11:00" },
      { weekday: 2, startTime: "09:07", endTime: "10:00" },
      { weekday: 3, startTime: "10:00", endTime: "09:00" },
      { weekday: 4, startTime: "09:05", endTime: "10:10" },
    ]);
    expect(checkWeek(week)).toEqual({
      "1.0":
        "Ranges of one day must not overlap or touch; join them into one range",
      "1.1":
        "Ranges of one day must not overlap or touch; join them into one range",
      "2.0": "Times must be on 5-minute clock times",
      "3.0": "The end must be after the start",
    });
  });

  it("nextRange follows the day's last range and stays before midnight", () => {
    expect(nextRange([])).toEqual({ startTime: "09:00", endTime: "12:00" });
    expect(nextRange([{ startTime: "08:00", endTime: "12:00" }])).toEqual({
      startTime: "13:00",
      endTime: "15:00",
    });
    expect(nextRange([{ startTime: "08:00", endTime: "12:10" }])).toEqual({
      startTime: "13:15",
      endTime: "15:15",
    });
    expect(nextRange([{ startTime: "20:00", endTime: "23:00" }])).toEqual({
      startTime: "23:30",
      endTime: "23:45",
    });
  });

  it("timeZoneGroups groups the platform's zones by region and keeps an unknown current one", () => {
    const groups = timeZoneGroups("Mars/Olympus");
    expect(groups.find((group) => group.region === "Africa")?.zones).toContain(
      "Africa/Tunis",
    );
    expect(groups.find((group) => group.region === "Mars")?.zones).toEqual([
      "Mars/Olympus",
    ]);
  });

  it("toSettingsBody turns the form's texts into numbers", () => {
    // An answer that still carries a field the settings no longer have.
    const answer = { ...settings(), slotMinutes: 20 };
    expect(toSettingsBody(toSettingsFormValues(answer))).toEqual({
      timezone: "Africa/Tunis",
      horizonDays: 60,
      minNoticeMinutes: 120,
      cancellationDeadlineHours: 24,
      onlineBookingEnabled: false,
    });
  });
});

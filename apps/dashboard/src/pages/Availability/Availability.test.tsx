import { screen, waitFor, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import Api from "sdks";
import { renderRoutes } from "testing/render";
import { makeClaims } from "testing/token";
import { afterEach, describe, expect, it, vi } from "vitest";

import { availabilityLinks, bookingSettingsRoutes, workingHoursRoutes } from ".";
import {
  apiRangeErrors,
  checkWeek,
  gridTimes,
  nextRange,
  ONLINE_BOOKING_EXPLANATION,
  ONLINE_BOOKING_WHERE,
  timeZoneGroups,
  toRules,
  toSettingsBody,
  toSettingsFormValues,
  toWeekForm,
} from "./availabilityOptions";


vi.mock("sdks", async () => (await import("testing/sdkMock")).sdkModule());

const sdk = vi.mocked(Api.medicalHistoriesSDK);

const PRACTICE_ID = "000000000000000000000001";
const access = (...entries: [string, string][]) =>
  entries.map(([resource, accessPrivilege]) => ({ resource, accessPrivilege }));
const tokens = {
  doctor: makeClaims({
    userId: "u2",
    practiceId: PRACTICE_ID,
    role: {
      name: "DOCTOR",
      accessResources: access(["PATIENTS", "READ_ALL"], ["AVAILABILITY", "READ"], ["AVAILABILITY", "WRITE"]),
    },
  }),
  reader: makeClaims({
    userId: "u4",
    practiceId: PRACTICE_ID,
    role: { name: "READER", accessResources: access(["PATIENTS", "READ_ALL"], ["AVAILABILITY", "READ"]) },
  }),
  noAvailability: makeClaims({
    userId: "u5",
    practiceId: PRACTICE_ID,
    role: { name: "DOCTOR", accessResources: access(["PATIENTS", "READ_ALL"]) },
  }),
  withoutPractice: makeClaims({
    userId: "u6",
    role: { name: "DOCTOR", accessResources: access(["AVAILABILITY", "READ"], ["AVAILABILITY", "WRITE"]) },
  }),
};

const settings = (over: Record<string, unknown> = {}) => ({
  timezone: "Africa/Tunis",
  slotMinutes: 30,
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
  renderRoutes([{ path: "/booking-settings", children: bookingSettingsRoutes }], {
    route: "/booking-settings",
    auth: { claims: token },
  });

const loadHours = ({
  rules = [{ weekday: 1, startTime: "08:00", endTime: "12:00" }],
  exceptions = [] as unknown[],
  slotMinutes = 30,
} = {}) => {
  sdk.getBookingSettings.mockResolvedValue(settings({ slotMinutes }) as never);
  sdk.getMyAvailability.mockResolvedValue({ rules } as never);
  sdk.getMyAvailabilityExceptions.mockResolvedValue(exceptions as never);
};

afterEach(() => {
  vi.clearAllMocks();
  vi.restoreAllMocks();
});

describe("Working hours page: the week", () => {
  it("shows each weekday's ranges, closed days and the practice's time zone", async () => {
    loadHours();

    openHours();

    const monday = await screen.findByRole("group", { name: "Monday" });
    expect(within(monday).getByRole("combobox", { name: "Monday range 1 start" })).toHaveValue("08:00");
    expect(within(monday).getByRole("combobox", { name: "Monday range 1 end" })).toHaveValue("12:00");
    expect(within(screen.getByRole("group", { name: "Sunday" })).getByText("Closed")).toBeInTheDocument();
    expect(screen.getByText(/practice's time zone \(Africa\/Tunis\), on its 30-minute grid/)).toBeInTheDocument();
    expect(screen.getByText("No closed days.")).toBeInTheDocument();
  });

  it("offers times on the practice's grid only", async () => {
    loadHours({ slotMinutes: 45, rules: [{ weekday: 1, startTime: "09:00", endTime: "12:00" }] });

    openHours();

    const start = await screen.findByRole("combobox", { name: "Monday range 1 start" });
    const options = within(start).getAllByRole("option").map((option) => option.textContent);
    expect(options).toContain("00:45");
    expect(options).not.toContain("00:30");
    expect(options[options.length - 1]).toBe("23:15");
  });

  it("adds a range, changes it and saves the whole week", async () => {
    loadHours();
    sdk.saveMyAvailability.mockImplementation(async ({ body }) => body as never);
    const user = userEvent.setup();
    openHours();

    await user.click(await screen.findByRole("button", { name: "Add a range on Tuesday" }));
    await user.selectOptions(screen.getByRole("combobox", { name: "Tuesday range 1 end" }), "13:30");
    await user.click(screen.getByRole("button", { name: "Add a range on Monday" }));
    await user.click(screen.getByRole("button", { name: "Save working hours" }));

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
    sdk.saveMyAvailability.mockResolvedValue({ rules: [] } as never);
    const user = userEvent.setup();
    openHours();

    await user.click(await screen.findByRole("button", { name: "Remove Monday range 1" }));
    await user.click(screen.getByRole("button", { name: "Save working hours" }));

    await waitFor(() =>
      expect(sdk.saveMyAvailability).toHaveBeenCalledWith({ body: { rules: [] } })
    );
  });

  it("refuses an end before the start and overlapping ranges without calling the API", async () => {
    loadHours({
      rules: [
        { weekday: 1, startTime: "08:00", endTime: "12:00" },
        { weekday: 1, startTime: "14:00", endTime: "16:00" },
      ],
    });
    const user = userEvent.setup();
    openHours();

    await user.selectOptions(await screen.findByRole("combobox", { name: "Monday range 1 end" }), "07:00");
    await user.selectOptions(screen.getByRole("combobox", { name: "Monday range 2 start" }), "12:00");
    await user.click(screen.getByRole("button", { name: "Save working hours" }));

    expect(await screen.findByText("The end must be after the start")).toBeInTheDocument();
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
        fields: [{ path: "rules[1].startTime", msg: "Wednesday 09:00 is not on the 60-minute grid of this practice" }],
      })
    );
    const user = userEvent.setup();
    openHours();

    await user.click(await screen.findByRole("button", { name: "Save working hours" }));

    const wednesday = screen.getByRole("group", { name: "Wednesday" });
    expect(
      await within(wednesday).findByText("Wednesday 09:00 is not on the 60-minute grid of this practice")
    ).toBeInTheDocument();
  });

  it("is read-only without WRITE on AVAILABILITY", async () => {
    loadHours();

    openHours(tokens.reader);

    expect(await screen.findByRole("combobox", { name: "Monday range 1 start" })).toBeDisabled();
    expect(screen.queryByRole("button", { name: "Save working hours" })).not.toBeInTheDocument();
    expect(screen.queryByRole("button", { name: /Add a range/ })).not.toBeInTheDocument();
    expect(screen.queryByRole("button", { name: "Add closed period" })).not.toBeInTheDocument();
  });

  it("tells an account without a practice and asks nothing", async () => {
    openHours(tokens.withoutPractice);

    expect(await screen.findByRole("heading", { name: "No practice" })).toBeInTheDocument();
    expect(sdk.getMyAvailability).not.toHaveBeenCalled();
    expect(sdk.getBookingSettings).not.toHaveBeenCalled();
  });

  it("is closed without READ on AVAILABILITY", async () => {
    openHours(tokens.noAvailability);

    expect(await screen.findByRole("heading", { name: "No access" })).toBeInTheDocument();
    expect(sdk.getMyAvailability).not.toHaveBeenCalled();
  });

  it("says so when the hours cannot be loaded", async () => {
    sdk.getBookingSettings.mockResolvedValue(settings() as never);
    sdk.getMyAvailability.mockRejectedValue(axiosError(500, { message: "boom" }));
    sdk.getMyAvailabilityExceptions.mockResolvedValue([] as never);

    openHours();

    expect(await screen.findByText("Your working hours could not be loaded.")).toBeInTheDocument();
  });
});

describe("Working hours page: closed days", () => {
  const closed = [
    { _id: "e1", fromDate: "2027-01-04", toDate: "2027-01-08", reason: "Conference" },
    { _id: "e2", fromDate: "2027-02-01", toDate: "2027-02-01" },
  ];

  it("lists the closed periods with their reason", async () => {
    loadHours({ exceptions: closed });

    openHours();

    const list = await screen.findByRole("list", { name: "Closed days" });
    expect(within(list).getByText(/4 Jan 2027 to 8 Jan 2027/)).toBeInTheDocument();
    expect(within(list).getByText("(Conference)")).toBeInTheDocument();
    expect(within(list).getByText("1 Feb 2027")).toBeInTheDocument();
  });

  it("adds a closed period with a reason", async () => {
    loadHours();
    sdk.addAvailabilityException.mockResolvedValue({ _id: "e3" } as never);
    const user = userEvent.setup();
    openHours();

    await user.type(await screen.findByLabelText("First day"), "2027-03-01");
    await user.type(screen.getByLabelText("Last day"), "2027-03-02");
    await user.type(screen.getByLabelText("Reason (optional)"), " Holiday ");
    await user.click(screen.getByRole("button", { name: "Add closed period" }));

    await waitFor(() =>
      expect(sdk.addAvailabilityException).toHaveBeenCalledWith({
        body: { fromDate: "2027-03-01", toDate: "2027-03-02", reason: "Holiday" },
      })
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

    expect(await screen.findByText("The last day must not be before the first day")).toBeInTheDocument();
    expect(sdk.addAvailabilityException).not.toHaveBeenCalled();
  });

  it("shows the API's error on its field", async () => {
    loadHours();
    sdk.addAvailabilityException.mockRejectedValue(
      axiosError(422, { message: "Validation failed", fields: [{ path: "toDate", msg: "A closed period covers at most 366 days" }] })
    );
    const user = userEvent.setup();
    openHours();

    await user.type(await screen.findByLabelText("First day"), "2027-01-01");
    await user.type(screen.getByLabelText("Last day"), "2028-06-01");
    await user.click(screen.getByRole("button", { name: "Add closed period" }));

    expect(await screen.findByText("A closed period covers at most 366 days")).toBeInTheDocument();
  });

  it("removes a closed period after confirmation, and not without it", async () => {
    loadHours({ exceptions: closed });
    sdk.deleteAvailabilityException.mockResolvedValue("OK" as never);
    const confirm = vi.spyOn(window, "confirm").mockReturnValueOnce(false).mockReturnValueOnce(true);
    const user = userEvent.setup();
    openHours();

    const remove = await screen.findByRole("button", { name: "Remove closed period 1 Feb 2027" });
    await user.click(remove);
    expect(sdk.deleteAvailabilityException).not.toHaveBeenCalled();
    await user.click(remove);

    expect(confirm).toHaveBeenLastCalledWith("Delete the closed period 1 Feb 2027? This cannot be undone.");
    await waitFor(() =>
      expect(sdk.deleteAvailabilityException).toHaveBeenCalledWith({ params: { id: "e2" } })
    );
  });
});

describe("Booking settings page", () => {
  it("shows the settings, a grouped time zone list and what the switch does", async () => {
    sdk.getBookingSettings.mockResolvedValue(settings() as never);

    openSettings();

    const timezone = await screen.findByRole("combobox", { name: "Time zone" });
    expect(timezone).toHaveValue("Africa/Tunis");
    expect(within(timezone).getByRole("group", { name: "Africa" })).toBeInTheDocument();
    expect(within(timezone).getByRole("group", { name: "Europe" })).toBeInTheDocument();
    expect(screen.getByRole("combobox", { name: "Slot length" })).toHaveValue("30");
    expect(screen.getByRole("spinbutton", { name: "How far ahead (days)" })).toHaveValue(60);
    expect(screen.getByRole("spinbutton", { name: "Minimum notice (minutes)" })).toHaveValue(120);
    expect(screen.getByRole("spinbutton", { name: "Cancellation deadline (hours)" })).toHaveValue(24);
    expect(screen.getByRole("switch", { name: "Online booking" })).not.toBeChecked();
    expect(screen.getByText(`${ONLINE_BOOKING_EXPLANATION} ${ONLINE_BOOKING_WHERE}`)).toBeInTheDocument();
    expect(ONLINE_BOOKING_WHERE).toMatch(/Online bookings/);
    expect(screen.queryByText(/cannot book online yet/)).not.toBeInTheDocument();
  });

  it("saves every field with numbers and shows a toast", async () => {
    sdk.getBookingSettings.mockResolvedValue(settings() as never);
    sdk.saveBookingSettings.mockImplementation(async ({ body }) => ({ ...body, practiceSuspended: false }) as never);
    const user = userEvent.setup();
    openSettings();

    await user.selectOptions(await screen.findByRole("combobox", { name: "Time zone" }), "Europe/Berlin");
    await user.selectOptions(screen.getByRole("combobox", { name: "Slot length" }), "45");
    await user.clear(screen.getByRole("spinbutton", { name: "How far ahead (days)" }));
    await user.type(screen.getByRole("spinbutton", { name: "How far ahead (days)" }), "90");
    await user.click(screen.getByRole("switch", { name: "Online booking" }));
    await user.click(screen.getByRole("button", { name: "Save settings" }));

    await waitFor(() =>
      expect(sdk.saveBookingSettings).toHaveBeenCalledWith({
        body: {
          timezone: "Europe/Berlin",
          slotMinutes: 45,
          horizonDays: 90,
          minNoticeMinutes: 120,
          cancellationDeadlineHours: 24,
          onlineBookingEnabled: true,
        },
      })
    );
    expect(await screen.findByText("Booking settings saved")).toBeInTheDocument();
  });

  it("refuses a value out of range without calling the API", async () => {
    sdk.getBookingSettings.mockResolvedValue(settings() as never);
    const user = userEvent.setup();
    openSettings();

    await user.clear(await screen.findByRole("spinbutton", { name: "How far ahead (days)" }));
    await user.type(screen.getByRole("spinbutton", { name: "How far ahead (days)" }), "181");
    await user.click(screen.getByRole("button", { name: "Save settings" }));

    expect(await screen.findByText("How far ahead must be a whole number from 1 to 180")).toBeInTheDocument();
    expect(sdk.saveBookingSettings).not.toHaveBeenCalled();
  });

  it("shows the API's refusal of a slot length on its field", async () => {
    sdk.getBookingSettings.mockResolvedValue(settings() as never);
    const message =
      "Working hours of this practice do not fit 60-minute slots: Monday 09:30-12:00. Change those hours first.";
    sdk.saveBookingSettings.mockRejectedValue(
      axiosError(422, { message: "Validation failed", fields: [{ path: "slotMinutes", msg: message }] })
    );
    const user = userEvent.setup();
    openSettings();

    await user.selectOptions(await screen.findByRole("combobox", { name: "Slot length" }), "60");
    await user.click(screen.getByRole("button", { name: "Save settings" }));

    expect(await screen.findByText(message)).toBeInTheDocument();
  });

  it("tells a suspended practice that online booking stays off", async () => {
    sdk.getBookingSettings.mockResolvedValue(settings({ practiceSuspended: true }) as never);

    openSettings();

    expect(await screen.findByRole("status")).toHaveTextContent(/suspended by an administrator/);
  });

  it("is read-only without WRITE on AVAILABILITY", async () => {
    sdk.getBookingSettings.mockResolvedValue(settings() as never);

    openSettings(tokens.reader);

    expect(await screen.findByRole("combobox", { name: "Time zone" })).toBeDisabled();
    expect(screen.getByRole("switch", { name: "Online booking" })).toBeDisabled();
    expect(screen.queryByRole("button", { name: "Save settings" })).not.toBeInTheDocument();
  });

  it("tells an account without a practice and asks nothing", async () => {
    openSettings(tokens.withoutPractice);

    expect(await screen.findByRole("heading", { name: "No practice" })).toBeInTheDocument();
    expect(sdk.getBookingSettings).not.toHaveBeenCalled();
  });
});

describe("navigation entries", () => {
  it("need READ on AVAILABILITY", () => {
    expect(availabilityLinks.map((link) => [link.pageName, link.path, link.requires])).toEqual([
      ["Working hours", "/working-hours", { privilege: "READ", resource: "AVAILABILITY" }],
      ["Booking settings", "/booking-settings", { privilege: "READ", resource: "AVAILABILITY" }],
    ]);
  });
});

describe("helpers", () => {
  it("gridTimes counts from midnight", () => {
    expect(gridTimes(60)).toHaveLength(24);
    expect(gridTimes(20).slice(0, 4)).toEqual(["00:00", "00:20", "00:40", "01:00"]);
    expect(gridTimes(15).at(-1)).toBe("23:45");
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
    expect(apiRangeErrors(axiosError(422, { fields: [{ path: "rules[2].endTime", msg: "Bad" }] }), origin)).toEqual({
      "0.0": "Bad",
    });
  });

  it("checkWeek applies the API's rules", () => {
    const week = toWeekForm([
      { weekday: 1, startTime: "09:00", endTime: "10:00" },
      { weekday: 1, startTime: "10:00", endTime: "11:00" },
      { weekday: 2, startTime: "09:10", endTime: "10:00" },
      { weekday: 3, startTime: "10:00", endTime: "09:00" },
      { weekday: 4, startTime: "09:00", endTime: "10:00" },
    ]);
    expect(checkWeek(week, 30)).toEqual({
      "1.0": "Ranges of one day must not overlap or touch; join them into one range",
      "1.1": "Ranges of one day must not overlap or touch; join them into one range",
      "2.0": "Times must be on the 30-minute grid",
      "3.0": "The end must be after the start",
    });
  });

  it("nextRange follows the day's last range and stays before midnight", () => {
    expect(nextRange([], 30)).toEqual({ startTime: "09:00", endTime: "12:00" });
    expect(nextRange([{ startTime: "08:00", endTime: "12:00" }], 30)).toEqual({ startTime: "13:00", endTime: "15:00" });
    expect(nextRange([{ startTime: "08:00", endTime: "12:10" }], 45)).toEqual({ startTime: "13:30", endTime: "15:30" });
    expect(nextRange([{ startTime: "20:00", endTime: "23:00" }], 30)).toEqual({ startTime: "23:00", endTime: "23:30" });
  });

  it("timeZoneGroups groups the platform's zones by region and keeps an unknown current one", () => {
    const groups = timeZoneGroups("Mars/Olympus");
    expect(groups.find((group) => group.region === "Africa")?.zones).toContain("Africa/Tunis");
    expect(groups.find((group) => group.region === "Mars")?.zones).toEqual(["Mars/Olympus"]);
  });

  it("toSettingsBody turns the form's texts into numbers", () => {
    expect(toSettingsBody(toSettingsFormValues(settings({ slotMinutes: 20 }) as never))).toEqual({
      timezone: "Africa/Tunis",
      slotMinutes: 20,
      horizonDays: 60,
      minNoticeMinutes: 120,
      cancellationDeadlineHours: 24,
      onlineBookingEnabled: false,
    });
  });
});

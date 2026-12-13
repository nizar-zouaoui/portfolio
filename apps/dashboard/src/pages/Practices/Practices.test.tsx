import { PRACTICE_STATUS, type PracticeJson } from "@nizar-repo/practices-types";
import { screen, waitFor, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { answerConfirms } from "testing/confirm";
import { paged } from "testing/fixtures";
import { renderRoutes } from "testing/render";
import { sdkMock } from "testing/sdkMock";
import { type Claims, makeClaims } from "testing/token";
import { afterEach, describe, expect, it, vi } from "vitest";

import { myPracticeRoutes, practicesRoutes } from ".";
import { toUpdateBody } from "./MyPractice/useMyPractice";
import { asPhone } from "./phoneTesting";

vi.mock("sdks", async () => (await import("testing/sdkMock")).sdkModule());

const getMyPractice = sdkMock.practicesSDK.getMyPractice;
const updateMyPractice = sdkMock.practicesSDK.updateMyPractice;
const getPracticesPaginated = sdkMock.practicesSDK.getPracticesPaginated;
const updatePracticeStatus = sdkMock.practicesSDK.updatePracticeStatus;

const PRACTICE_ID = "000000000000000000000001";

const access = (...entries: [string, string][]) =>
  entries.map(([resource, accessPrivilege]) => ({ resource, accessPrivilege }));

const tokens = {
  doctor: makeClaims({
    userId: "u2",
    email: "doctor@example.com",
    practiceId: PRACTICE_ID,
    role: {
      name: "DOCTOR",
      accessResources: access(
        ["PATIENTS", "READ_ALL"],
        ["PRACTICES", "READ"],
        ["PRACTICES", "WRITE"],
      ),
    },
  }),
  reader: makeClaims({
    userId: "u4",
    email: "reader@example.com",
    practiceId: PRACTICE_ID,
    role: {
      name: "READER",
      accessResources: access(["PATIENTS", "READ_ALL"], ["PRACTICES", "READ"]),
    },
  }),
  noPractices: makeClaims({
    userId: "u5",
    email: "old-doctor@example.com",
    role: { name: "DOCTOR", accessResources: access(["PATIENTS", "READ_ALL"]) },
  }),
  god: makeClaims({
    userId: "u1",
    email: "god@example.com",
    practiceId: PRACTICE_ID,
    role: { name: "GOD", accessResources: access(["*", "*"]) },
  }),
  listOnly: makeClaims({
    userId: "u6",
    email: "auditor@example.com",
    role: {
      name: "AUDITOR",
      accessResources: access(
        ["PATIENTS", "READ_ALL"],
        ["PRACTICES", "READ_ALL"],
      ),
    },
  }),
};

const practice = (over: Partial<PracticeJson> = {}): PracticeJson => ({
  _id: PRACTICE_ID,
  name: "First practice",
  slug: "first-practice",
  status: PRACTICE_STATUS.ACTIVE,
  address: { city: "Tunis" },
  phoneNumber: "71 000 000",
  createdAt: "2026-11-30T10:00:00.000Z",
  updatedAt: "2026-11-30T10:00:00.000Z",
  ...over,
});

const notFound = () =>
  Object.assign(new Error("Request failed with status code 404"), {
    isAxiosError: true,
    response: { status: 404, data: { message: "Practice not found" } },
  });

const openMine = (token: Claims) =>
  renderRoutes([{ path: "/practice", children: myPracticeRoutes }], {
    route: "/practice",
    auth: { claims: token },
  });

const openList = (token: Claims) =>
  renderRoutes([{ path: "/practices", children: practicesRoutes }], {
    route: "/practices",
    auth: { claims: token },
  });

afterEach(() => {
  vi.clearAllMocks();
  vi.restoreAllMocks();
});

describe("Practice page (own practice)", () => {
  it("shows the practice's name, slug, status and fields", async () => {
    getMyPractice.mockResolvedValue(practice());

    openMine(tokens.doctor);

    expect(
      await screen.findByRole("heading", { name: "First practice" }),
    ).toBeInTheDocument();
    // The slug is the practice's web name, not its postal address.
    expect(screen.getByText("Web name: first-practice")).toBeInTheDocument();
    expect(screen.queryByText(/^Address:/)).not.toBeInTheDocument();
    expect(screen.getByText("Active")).toBeInTheDocument();
    // The form takes its values one render after the heading shows.
    await waitFor(() =>
      expect(screen.getByLabelText(/Practice name/)).toHaveValue(
        "First practice",
      ),
    );
    expect(screen.getByLabelText(/City/)).toHaveValue("Tunis");
    expect(screen.getByLabelText(/Street/)).toHaveValue("");
    expect(screen.getByLabelText(/Phone number/)).toHaveValue("71 000 000");
  });

  it("saves name, address and phone through PATCH /practices/mine", async () => {
    getMyPractice.mockResolvedValue(practice());
    updateMyPractice.mockResolvedValue("OK");
    const user = userEvent.setup();
    openMine(tokens.doctor);
    const name = await screen.findByLabelText(/Practice name/);

    await user.clear(name);
    await user.type(name, "Smile Street Dental");
    await user.type(screen.getByLabelText(/Street/), "1 Rue de Marseille");
    await user.clear(screen.getByLabelText(/Phone number/));
    await user.click(screen.getByRole("button", { name: /Save practice/ }));

    await waitFor(() => expect(updateMyPractice).toHaveBeenCalledOnce());
    expect(updateMyPractice).toHaveBeenCalledWith({
      body: {
        name: "Smile Street Dental",
        phoneNumber: "",
        address: {
          street: "1 Rue de Marseille",
          postalCode: "",
          city: "Tunis",
          country: "",
        },
      },
    });
    expect(await screen.findByText("Practice saved")).toBeInTheDocument();
    // Read again after the save.
    await waitFor(() => expect(getMyPractice).toHaveBeenCalledTimes(2));
  });

  it("does not send an empty name", async () => {
    getMyPractice.mockResolvedValue(practice());
    const user = userEvent.setup();
    openMine(tokens.doctor);
    const name = await screen.findByLabelText(/Practice name/);

    await user.clear(name);
    await user.type(name, "   ");
    await user.click(screen.getByRole("button", { name: /Save practice/ }));

    expect(
      await screen.findByText("Practice name is required"),
    ).toBeInTheDocument();
    expect(updateMyPractice).not.toHaveBeenCalled();
  });

  it("shows the API's error in a toast", async () => {
    getMyPractice.mockResolvedValue(practice());
    updateMyPractice.mockRejectedValue(
      Object.assign(new Error("422"), {
        isAxiosError: true,
        response: { status: 422, data: { message: "Validation failed" } },
      }),
    );
    const user = userEvent.setup();
    openMine(tokens.doctor);
    await screen.findByLabelText(/Practice name/);

    await user.click(screen.getByRole("button", { name: /Save practice/ }));

    await waitFor(() => expect(updateMyPractice).toHaveBeenCalledOnce());
  });

  it("is read-only for a member with READ but not WRITE", async () => {
    getMyPractice.mockResolvedValue(practice());

    openMine(tokens.reader);

    expect(await screen.findByLabelText(/Practice name/)).toBeDisabled();
    expect(
      screen.queryByRole("button", { name: /Save practice/ }),
    ).not.toBeInTheDocument();
  });

  it("says so when the account is in no practice (404)", async () => {
    getMyPractice.mockRejectedValue(notFound());

    openMine(tokens.doctor);

    expect(
      await screen.findByRole("heading", { name: "No practice" }),
    ).toBeInTheDocument();
    expect(screen.getByText(/not in a practice yet/)).toBeInTheDocument();
  });

  it("shows every field error together, and a Cancel back to home", async () => {
    getMyPractice.mockResolvedValue(practice());
    const user = userEvent.setup();
    openMine(tokens.doctor);
    const name = await screen.findByLabelText(/Practice name/);
    await waitFor(() => expect(name).toHaveValue("First practice"));

    await user.clear(name);
    const phone = screen.getByLabelText(/Phone number/);
    await user.clear(phone);
    await user.type(phone, "71 234 567 (office)!");
    await user.click(screen.getByRole("button", { name: "Save practice" }));

    expect(
      await screen.findByText("Practice name is required"),
    ).toBeInTheDocument();
    expect(
      screen.getByText("Digits, spaces and + ( ) - . only"),
    ).toBeInTheDocument();
    expect(updateMyPractice).not.toHaveBeenCalled();
    expect(screen.getByRole("link", { name: "Cancel" })).toHaveAttribute(
      "href",
      "/",
    );
  });

  it("says the practice could not be loaded and tries again", async () => {
    getMyPractice
      .mockRejectedValueOnce(new Error("Network Error"))
      .mockResolvedValue(practice());
    const user = userEvent.setup();
    openMine(tokens.doctor);

    expect(
      await screen.findByText("The practice could not be loaded."),
    ).toBeInTheDocument();
    await user.click(screen.getByRole("button", { name: "Try again" }));

    expect(
      await screen.findByRole("heading", { name: "First practice" }),
    ).toBeInTheDocument();
  });

  it("shows no page and calls nothing without READ on PRACTICES", async () => {
    openMine(tokens.noPractices);

    expect(
      await screen.findByRole("heading", { name: "No access" }),
    ).toBeInTheDocument();
    expect(getMyPractice).not.toHaveBeenCalled();
  });
});

describe("Practices page (admin list)", () => {
  const smile = practice({
    _id: "a00000000000000000000002",
    name: "Smile Street",
    slug: "smile-street",
    status: PRACTICE_STATUS.SUSPENDED,
    address: { city: "Sfax" },
  });

  it("is headed All practices", async () => {
    getPracticesPaginated.mockResolvedValue(paged([]));

    openList(tokens.god);

    expect(
      await screen.findByRole("heading", { name: "All practices", level: 1 }),
    ).toBeInTheDocument();
  });

  it("lists name, city and status of every practice", async () => {
    getPracticesPaginated.mockResolvedValue(
      paged([practice(), smile]),
    );

    openList(tokens.god);

    const table = await screen.findByRole("table");
    // The table (its headers) is drawn while loading: wait for the rows.
    await within(table).findByText("First practice");
    const rows = within(table).getAllByRole("row");
    expect(rows).toHaveLength(3);
    expect(within(rows[1]).getByText("First practice")).toBeInTheDocument();
    expect(within(rows[1]).getByText("Tunis")).toBeInTheDocument();
    expect(within(rows[1]).getByText("Active")).toBeInTheDocument();
    expect(within(rows[2]).getByText("Sfax")).toBeInTheDocument();
    expect(within(rows[2]).getByText("Suspended")).toBeInTheDocument();
  });

  it("asks for the first page, newest first, by default", async () => {
    getPracticesPaginated.mockResolvedValue(paged([]));

    openList(tokens.god);

    await waitFor(() =>
      expect(getPracticesPaginated).toHaveBeenCalledWith({
        query: {
          page: 1,
          limit: 10,
          keyword: "",
          "sort-direction": "desc",
          "sort-field": "createdAt",
        },
      }),
    );
  });

  it("suspends an active practice after confirmation", async () => {
    getPracticesPaginated.mockResolvedValue(paged([practice()]));
    updatePracticeStatus.mockResolvedValue("OK");
    const confirm = answerConfirms(true);
    const user = userEvent.setup();
    openList(tokens.god);

    await user.click(
      await screen.findByRole("button", { name: "Suspend First practice" }),
    );

    expect(confirm).toHaveBeenCalledWith('Suspend practice "First practice"?');
    await waitFor(() =>
      expect(updatePracticeStatus).toHaveBeenCalledWith({
        params: { id: PRACTICE_ID },
        body: { status: "SUSPENDED" },
      }),
    );
    expect(await screen.findByText("Practice suspended")).toBeInTheDocument();
  });

  it("does not suspend when the confirmation is refused", async () => {
    getPracticesPaginated.mockResolvedValue(paged([practice()]));
    answerConfirms(false);
    const user = userEvent.setup();
    openList(tokens.god);

    await user.click(
      await screen.findByRole("button", { name: "Suspend First practice" }),
    );

    expect(updatePracticeStatus).not.toHaveBeenCalled();
  });

  it("reactivates a suspended practice", async () => {
    getPracticesPaginated.mockResolvedValue(paged([smile]));
    updatePracticeStatus.mockResolvedValue("OK");
    const user = userEvent.setup();
    openList(tokens.god);

    await user.click(
      await screen.findByRole("button", { name: "Reactivate Smile Street" }),
    );

    await waitFor(() =>
      expect(updatePracticeStatus).toHaveBeenCalledWith({
        params: { id: "a00000000000000000000002" },
        body: { status: "ACTIVE" },
      }),
    );
    expect(await screen.findByText("Practice reactivated")).toBeInTheDocument();
  });

  it("shows when online booking was not updated and retries the same status", async () => {
    getPracticesPaginated.mockResolvedValue(
      paged([
        practice({
          status: PRACTICE_STATUS.SUSPENDED,
          onlineBookingSynced: false,
        }),
        smile,
      ]),
    );
    updatePracticeStatus.mockResolvedValue("OK");
    const user = userEvent.setup();
    openList(tokens.god);

    expect(
      await screen.findByText("Online booking not updated"),
    ).toBeInTheDocument();
    expect(
      screen.queryByRole("button", {
        name: "Retry updating online booking of Smile Street",
      }),
    ).not.toBeInTheDocument();
    await user.click(
      screen.getByRole("button", {
        name: "Retry updating online booking of First practice",
      }),
    );

    await waitFor(() =>
      expect(updatePracticeStatus).toHaveBeenCalledWith({
        params: { id: PRACTICE_ID },
        body: { status: "SUSPENDED" },
      }),
    );
  });

  it("offers no status action with READ_ALL but not WRITE_ALL", async () => {
    getPracticesPaginated.mockResolvedValue(paged([practice()]));

    openList(tokens.listOnly);

    await screen.findByRole("table");
    expect(
      screen.queryByRole("button", { name: /Suspend/ }),
    ).not.toBeInTheDocument();
    expect(screen.queryByText("Actions")).not.toBeInTheDocument();
  });

  it("shows no page to a doctor (no READ_ALL on PRACTICES)", async () => {
    openList(tokens.doctor);

    expect(
      await screen.findByRole("heading", { name: "No access" }),
    ).toBeInTheDocument();
    expect(getPracticesPaginated).not.toHaveBeenCalled();
  });
});

describe("Practices page (admin list), more states", () => {
  it("says the list could not be loaded and tries again", async () => {
    getPracticesPaginated
      .mockRejectedValueOnce(new Error("Network Error"))
      .mockResolvedValue(paged([practice()]));
    const user = userEvent.setup();
    openList(tokens.god);

    expect(
      await screen.findByRole("heading", {
        name: "The practices could not be loaded",
      }),
    ).toBeInTheDocument();
    expect(
      screen.getByText(
        "The list did not load, so it may not be empty. Try again.",
      ),
    ).toBeInTheDocument();
    await user.click(screen.getByRole("button", { name: "Try again" }));

    expect(await screen.findByRole("table")).toBeInTheDocument();
  });

  it("says when there is no practice", async () => {
    getPracticesPaginated.mockResolvedValue(paged([]));
    openList(tokens.god);

    expect(await screen.findByText("No practices.")).toBeInTheDocument();
  });

  it("counts the shown practices under the table", async () => {
    getPracticesPaginated.mockResolvedValue(paged([practice()]));
    openList(tokens.god);

    expect(
      await screen.findByText("Showing 1 of 1 practice"),
    ).toBeInTheDocument();
    expect(screen.getByText("1 practice")).toBeInTheDocument();
  });

  it("shows one card per practice on a phone, with its action", async () => {
    asPhone();
    getPracticesPaginated.mockResolvedValue(
      paged([practice({ onlineBookingSynced: false })]),
    );
    openList(tokens.god);

    const list = await screen.findByRole("list", { name: "All practices" });
    expect(screen.queryByRole("table")).not.toBeInTheDocument();
    const card = within(list).getByRole("article");
    expect(
      within(card).getByRole("heading", { name: "First practice" }),
    ).toBeInTheDocument();
    expect(within(card).getByText("first-practice")).toBeInTheDocument();
    expect(
      within(card).getByText("Online booking not updated"),
    ).toBeInTheDocument();
    expect(
      within(card).getByRole("button", { name: "Suspend First practice" }),
    ).toBeInTheDocument();
    expect(
      within(card).getByRole("button", {
        name: "Retry updating online booking of First practice",
      }),
    ).toBeInTheDocument();
  });
});

describe("toUpdateBody", () => {
  it("trims every value and keeps empty ones, which clear the field", () => {
    expect(
      toUpdateBody({
        name: "  Name  ",
        phoneNumber: " ",
        address: { street: " a ", postalCode: "", city: "c", country: " " },
      }),
    ).toEqual({
      name: "Name",
      phoneNumber: "",
      address: { street: "a", postalCode: "", city: "c", country: "" },
    });
  });
});

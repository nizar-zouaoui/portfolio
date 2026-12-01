import ApiSDK from "@nizar-repo/server-sdk";
import { screen, waitFor, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import Api from "sdks";
import { paged } from "testing/fixtures";
import { renderRoutes } from "testing/render";
import { type Claims, makeClaims } from "testing/token";
import { afterEach, describe, expect, it, vi } from "vitest";

import { applicationsRoutes } from ".";
import { statusFromSearch } from "./ApplicationsList/useApplicationsList";
import { displayStatusLabel } from "./applicationStatus";

vi.mock("sdks", async () => (await import("testing/sdkMock")).sdkModule());

const getApplicationsPaginated = vi.mocked(
  Api.practicesSDK.getApplicationsPaginated,
);
const getApplicationById = vi.mocked(Api.practicesSDK.getApplicationById);
const approveApplication = vi.mocked(Api.practicesSDK.approveApplication);
const rejectApplication = vi.mocked(Api.practicesSDK.rejectApplication);

const APPLICATION_ID = "6650aa0000000000000000aa";

const access = (...entries: [string, string][]) =>
  entries.map(([resource, accessPrivilege]) => ({ resource, accessPrivilege }));

const tokens = {
  god: makeClaims({
    userId: "u1",
    email: "god@example.com",
    role: { name: "GOD", accessResources: access(["*", "*"]) },
  }),
  reader: makeClaims({
    userId: "u2",
    email: "reader@example.com",
    role: {
      name: "REVIEWER",
      accessResources: access(
        ["PATIENTS", "READ_ALL"],
        ["DOCTOR_APPLICATIONS", "READ_ALL"],
      ),
    },
  }),
  doctor: makeClaims({
    userId: "u3",
    email: "doctor@example.com",
    role: {
      name: "DOCTOR",
      accessResources: access(["PATIENTS", "READ_ALL"], ["PRACTICES", "READ"]),
    },
  }),
};

const application = (over: Record<string, unknown> = {}) => ({
  _id: APPLICATION_ID,
  userId: "6650bb0000000000000000bb",
  applicantEmail: "dentist@example.com",
  status: "PENDING",
  practiceName: "Smile Street",
  address: {
    street: "1 Rue de Rome",
    postalCode: "1000",
    city: "Tunis",
    country: "Tunisia",
  },
  phoneNumber: "+216 71 000 000",
  licenceNumber: "TN-12345",
  roleGranted: false,
  createdAt: "2026-11-30T10:00:00.000Z",
  updatedAt: "2026-11-30T10:00:00.000Z",
  ...over,
});

/** A real axios error with the API's JSON answer, as the SDK rejects with. */
const httpError = (status: number, message: string): Promise<unknown> => {
  const api = new ApiSDK({ hostname: "http://gateway.test/api", force: true });
  // axios's own fetch adapter turns the status into an AxiosError.
  api.api.defaults.adapter = "fetch";
  api.api.defaults.env = {
    ...api.api.defaults.env,
    fetch: async () =>
      new Response(
        JSON.stringify({ message, timestamp: "2026-11-30T10:00:00.000Z" }),
        {
          status,
          headers: { "Content-Type": "application/json" },
        },
      ),
  } as never;
  return api.api
    .get("http://gateway.test/api")
    .catch((error: unknown) => error);
};

const openList = (token: Claims, route = "/applications") =>
  renderRoutes([{ path: "/applications", children: applicationsRoutes }], {
    route,
    auth: { claims: token },
  });

const openDetail = (token: Claims) =>
  renderRoutes([{ path: "/applications", children: applicationsRoutes }], {
    route: `/applications/${APPLICATION_ID}`,
    auth: { claims: token },
  });

/** The approval succeeds, and every later read shows the approved application. */
const approvedFromNowOn = () =>
  approveApplication.mockImplementation(async () => {
    const approved = application({
      status: "APPROVED",
      roleGranted: true,
      practiceId: APPLICATION_ID,
    });
    getApplicationById.mockResolvedValue(approved as never);
    return approved as never;
  });

afterEach(() => {
  vi.clearAllMocks();
  vi.restoreAllMocks();
});

describe("Doctor applications list", () => {
  it("shows applicant email, practice, city, status and submitted date", async () => {
    getApplicationsPaginated.mockResolvedValue(paged([application()]) as never);

    openList(tokens.god);

    const row = (await screen.findByText("dentist@example.com")).closest("tr")!;
    expect(within(row).getByText("Smile Street")).toBeInTheDocument();
    expect(within(row).getByText("Tunis")).toBeInTheDocument();
    expect(within(row).getByText("Pending")).toBeInTheDocument();
    expect(
      within(row).getByText(
        new Date("2026-11-30T10:00:00.000Z").toLocaleDateString(),
      ),
    ).toBeInTheDocument();
    expect(
      within(row).getByRole("link", {
        name: "Open the application of Smile Street",
      }),
    ).toBeInTheDocument();
  });

  it("asks for pending applications by default", async () => {
    getApplicationsPaginated.mockResolvedValue(paged([]) as never);

    openList(tokens.god);

    await waitFor(() => expect(getApplicationsPaginated).toHaveBeenCalled());
    expect(getApplicationsPaginated.mock.calls[0][0].query).toMatchObject({
      status: "PENDING",
    });
    expect(screen.getByLabelText("Status")).toHaveValue("PENDING");
  });

  it("filters by another status, and by none with All", async () => {
    getApplicationsPaginated.mockResolvedValue(paged([]) as never);
    const user = userEvent.setup();
    openList(tokens.god);
    await waitFor(() => expect(getApplicationsPaginated).toHaveBeenCalled());

    await user.selectOptions(screen.getByLabelText("Status"), "REJECTED");
    await waitFor(() =>
      expect(getApplicationsPaginated.mock.lastCall![0].query).toMatchObject({
        status: "REJECTED",
        page: 1,
      }),
    );

    await user.selectOptions(screen.getByLabelText("Status"), "ALL");
    await waitFor(() =>
      expect(
        getApplicationsPaginated.mock.lastCall![0].query,
      ).not.toHaveProperty("status"),
    );
  });

  it("starts from the status in the address", async () => {
    getApplicationsPaginated.mockResolvedValue(paged([]) as never);

    openList(tokens.god, "/applications?status=APPROVED");

    await waitFor(() => expect(getApplicationsPaginated).toHaveBeenCalled());
    expect(getApplicationsPaginated.mock.calls[0][0].query).toMatchObject({
      status: "APPROVED",
    });
  });

  it("shows an approval whose role was not granted as its own state", async () => {
    getApplicationsPaginated.mockResolvedValue(
      paged([application({ status: "APPROVED", roleGranted: false })]) as never,
    );

    openList(tokens.god);

    expect(
      await screen.findByText("Approved, role not granted"),
    ).toBeInTheDocument();
  });

  it("shows No access without READ_ALL on DOCTOR_APPLICATIONS", async () => {
    openList(tokens.doctor);

    expect(
      await screen.findByRole("heading", { name: "No access" }),
    ).toBeInTheDocument();
    expect(getApplicationsPaginated).not.toHaveBeenCalled();
  });
});

describe("Doctor application detail", () => {
  it("shows every field", async () => {
    getApplicationById.mockResolvedValue(application() as never);

    openDetail(tokens.god);

    expect(
      await screen.findByRole("heading", { name: "Smile Street" }),
    ).toBeInTheDocument();
    expect(getApplicationById).toHaveBeenCalledWith({
      params: { id: APPLICATION_ID },
    });
    for (const text of [
      "6650bb0000000000000000bb",
      "1 Rue de Rome",
      "1000",
      "Tunis",
      "Tunisia",
      "+216 71 000 000",
      "TN-12345",
    ])
      expect(screen.getByText(text)).toBeInTheDocument();
    expect(screen.getAllByText("dentist@example.com").length).toBeGreaterThan(
      0,
    );
    expect(screen.getByText("Pending")).toBeInTheDocument();
  });

  it("approves after confirmation and shows the result", async () => {
    getApplicationById.mockResolvedValue(application() as never);
    approvedFromNowOn();
    const confirm = vi.spyOn(window, "confirm").mockReturnValue(true);
    const user = userEvent.setup();
    openDetail(tokens.god);

    await user.click(await screen.findByRole("button", { name: "Approve" }));

    expect(confirm).toHaveBeenCalledWith(
      expect.stringContaining('Approve the application of "Smile Street"'),
    );
    await waitFor(() =>
      expect(approveApplication).toHaveBeenCalledWith({
        params: { id: APPLICATION_ID },
      }),
    );
    expect(
      await screen.findByText("Application approved: the practice is ready"),
    ).toBeInTheDocument();
    expect(await screen.findByText("Approved")).toBeInTheDocument();
    expect(
      screen.queryByRole("button", { name: "Approve" }),
    ).not.toBeInTheDocument();
  });

  it("does not approve when the confirmation is refused", async () => {
    getApplicationById.mockResolvedValue(application() as never);
    vi.spyOn(window, "confirm").mockReturnValue(false);
    const user = userEvent.setup();
    openDetail(tokens.god);

    await user.click(await screen.findByRole("button", { name: "Approve" }));

    expect(approveApplication).not.toHaveBeenCalled();
  });

  it("shows the API's message when the role could not be granted", async () => {
    getApplicationById.mockResolvedValue(application() as never);
    approveApplication.mockRejectedValue(
      await httpError(
        502,
        "The application is approved, but the role could not be granted; retry",
      ),
    );
    vi.spyOn(window, "confirm").mockReturnValue(true);
    const user = userEvent.setup();
    openDetail(tokens.god);

    await user.click(await screen.findByRole("button", { name: "Approve" }));

    expect(
      await screen.findByText(
        "The application is approved, but the role could not be granted; retry",
      ),
    ).toBeInTheDocument();
    // The page reloads the application, which now shows the retry state.
    await waitFor(() => expect(getApplicationById).toHaveBeenCalledTimes(2));
  });

  it("asks for a reason before rejecting", async () => {
    getApplicationById.mockResolvedValue(application() as never);
    const user = userEvent.setup();
    openDetail(tokens.god);

    await user.click(await screen.findByRole("button", { name: "Reject" }));

    expect(
      await screen.findByText("A reason is required to reject an application"),
    ).toBeInTheDocument();
    expect(rejectApplication).not.toHaveBeenCalled();
  });

  it("rejects with the trimmed reason", async () => {
    getApplicationById.mockResolvedValue(application() as never);
    rejectApplication.mockImplementation(async () => {
      const rejected = application({
        status: "REJECTED",
        rejectionReason: "Licence not found",
      });
      getApplicationById.mockResolvedValue(rejected as never);
      return rejected as never;
    });
    const user = userEvent.setup();
    openDetail(tokens.god);

    await user.type(
      await screen.findByLabelText(/Reason for rejection/),
      "  Licence not found ",
    );
    await user.click(screen.getByRole("button", { name: "Reject" }));

    await waitFor(() =>
      expect(rejectApplication).toHaveBeenCalledWith({
        params: { id: APPLICATION_ID },
        body: { reason: "Licence not found" },
      }),
    );
    expect(await screen.findByText("Application rejected")).toBeInTheDocument();
    expect(await screen.findByText("Licence not found")).toBeInTheDocument();
    expect(screen.getByText("Rejected")).toBeInTheDocument();
  });

  it("shows approved, role not granted, with a Retry button that approves again", async () => {
    getApplicationById.mockResolvedValue(
      application({
        status: "APPROVED",
        roleGranted: false,
        practiceId: APPLICATION_ID,
        decidedBy: "u1",
        decidedAt: "2026-11-30T11:00:00.000Z",
      }) as never,
    );
    approvedFromNowOn();
    const confirm = vi.spyOn(window, "confirm");
    const user = userEvent.setup();
    openDetail(tokens.god);

    expect(
      await screen.findByText("Approved, role not granted"),
    ).toBeInTheDocument();
    expect(screen.getByRole("status")).toHaveTextContent(
      "the role could not be granted",
    );
    expect(
      screen.queryByRole("button", { name: "Approve" }),
    ).not.toBeInTheDocument();
    expect(
      screen.queryByRole("button", { name: "Reject" }),
    ).not.toBeInTheDocument();

    await user.click(screen.getByRole("button", { name: "Retry" }));

    await waitFor(() =>
      expect(approveApplication).toHaveBeenCalledWith({
        params: { id: APPLICATION_ID },
      }),
    );
    expect(confirm).not.toHaveBeenCalled();
    expect(await screen.findByText("Approved")).toBeInTheDocument();
    expect(
      screen.queryByRole("button", { name: "Retry" }),
    ).not.toBeInTheDocument();
  });

  it("shows the reason of a rejected application and no action", async () => {
    getApplicationById.mockResolvedValue(
      application({
        status: "REJECTED",
        rejectionReason: "Licence expired",
      }) as never,
    );

    openDetail(tokens.god);

    expect(await screen.findByText("Licence expired")).toBeInTheDocument();
    expect(
      screen.queryByRole("button", { name: "Approve" }),
    ).not.toBeInTheDocument();
    expect(
      screen.queryByRole("button", { name: "Reject" }),
    ).not.toBeInTheDocument();
  });

  it("offers no decision without WRITE_ALL", async () => {
    getApplicationById.mockResolvedValue(application() as never);

    openDetail(tokens.reader);

    expect(
      await screen.findByRole("heading", { name: "Smile Street" }),
    ).toBeInTheDocument();
    expect(
      screen.queryByRole("button", { name: "Approve" }),
    ).not.toBeInTheDocument();
    expect(
      screen.queryByRole("button", { name: "Reject" }),
    ).not.toBeInTheDocument();
  });

  it("says so when the application cannot be loaded", async () => {
    getApplicationById.mockRejectedValue(
      await httpError(404, "Application not found"),
    );

    openDetail(tokens.god);

    expect(
      await screen.findByRole("heading", { name: "Application not found" }),
    ).toBeInTheDocument();
  });
});

describe("helpers", () => {
  it("reads the status filter from the address, pending by default", () => {
    expect(statusFromSearch(null)).toBe("PENDING");
    expect(statusFromSearch("nonsense")).toBe("PENDING");
    expect(statusFromSearch("ALL")).toBe("ALL");
    expect(statusFromSearch("REJECTED")).toBe("REJECTED");
  });

  it("labels each state", () => {
    expect(displayStatusLabel({ status: "PENDING" as never })).toBe("Pending");
    expect(
      displayStatusLabel({ status: "APPROVED" as never, roleGranted: true }),
    ).toBe("Approved");
    expect(
      displayStatusLabel({ status: "APPROVED" as never, roleGranted: false }),
    ).toBe("Approved, role not granted");
    expect(displayStatusLabel({ status: "REJECTED" as never })).toBe(
      "Rejected",
    );
  });
});

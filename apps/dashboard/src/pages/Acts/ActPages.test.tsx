import { screen, waitFor } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { makeAct, paged } from "testing/fixtures";
import { renderRoutes } from "testing/render";
import { sdkMock } from "testing/sdkMock";
import { afterEach, describe, expect, it, vi } from "vitest";

import actRoutes from ".";

vi.mock("sdks", async () => (await import("testing/sdkMock")).sdkModule());

const addAct = sdkMock.medicalHistoriesSDK.addAct;
const updateAct = sdkMock.medicalHistoriesSDK.updateAct;
const getActById = sdkMock.medicalHistoriesSDK.getActById;

const act = makeAct();
const DESCRIPTION = "Removal of plaque and tartar from all the teeth.";

const open = (path: string) => {
  sdkMock.medicalHistoriesSDK.getActsPaginated.mockResolvedValue(
    paged([act]),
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
  await user.clear(screen.getByLabelText(label));
  if (text) await user.type(screen.getByLabelText(label), text);
};

const fillValid = async (user: User) => {
  await type(user, /Procedure name/, "Root canal");
  await type(user, /Procedure description/, DESCRIPTION);
  await type(user, /Procedure cost/, "120.50");
  await type(user, /Duration \(minutes\)/, "45");
};

const submit = (user: User, name = "Save act") =>
  user.click(screen.getByRole("button", { name }));

afterEach(() => vi.clearAllMocks());

describe("AddAct", () => {
  it("posts the act and shows a toast", async () => {
    addAct.mockResolvedValue("created");
    const user = userEvent.setup();
    open("/acts/add");
    await fillValid(user);
    await submit(user);
    await waitFor(() => expect(addAct).toHaveBeenCalledOnce());
    expect(addAct.mock.calls[0][0].body).toMatchObject({
      name: "Root canal",
      description: DESCRIPTION,
      price: "120.50",
      durationMinutes: 45,
    });
    expect(
      await screen.findByText("Successfully added the act"),
    ).toBeInTheDocument();
  });

  it("asks for every field", async () => {
    const user = userEvent.setup();
    open("/acts/add");
    await submit(user);
    expect(
      await screen.findByText("Procedure name is required"),
    ).toBeInTheDocument();
    expect(screen.getByText("Description is required")).toBeInTheDocument();
    expect(screen.getByText("Price is required")).toBeInTheDocument();
    expect(screen.getByText("Duration is required")).toBeInTheDocument();
    expect(addAct).not.toHaveBeenCalled();
  });

  it.each([
    [/Procedure name/, "ab", "Name must be at least 3 characters"],
    [
      /Procedure name/,
      "Bad <name>",
      "Name can only contain letters, numbers, spaces, and basic punctuation",
    ],
    [
      /Procedure description/,
      "too short",
      "Description must be at least 20 characters",
    ],
    [/Procedure cost/, "-5", "Price cannot be negative"],
    [/Procedure cost/, "100000", "Price is too high"],
    [/Procedure cost/, "1.234", "Price can have maximum 2 decimal places"],
  ])("rejects %s = %s", async (label, text, message) => {
    const user = userEvent.setup();
    open("/acts/add");
    await fillValid(user);
    await type(user, label, text);
    await submit(user);
    expect(await screen.findByText(message)).toBeInTheDocument();
    expect(addAct).not.toHaveBeenCalled();
  });

  it("shows an error toast when the API refuses", async () => {
    addAct.mockRejectedValue(new Error("422"));
    const user = userEvent.setup();
    open("/acts/add");
    await fillValid(user);
    await submit(user);
    expect(
      await screen.findByText("The act could not be saved"),
    ).toBeInTheDocument();
    expect(screen.getByText("Please try again in a moment.")).toBeInTheDocument();
  });

  it("says a taken name in plain words under the name, not as a toast", async () => {
    addAct.mockRejectedValue(
      Object.assign(new Error("Request failed with status code 400"), {
        isAxiosError: true,
        response: { status: 400, data: { message: "Duplicate keys" } },
      }),
    );
    const user = userEvent.setup();
    open("/acts/add");
    await fillValid(user);
    await submit(user);
    expect(
      await screen.findByText(
        "An act with this name already exists. Choose another name.",
      ),
    ).toBeInTheDocument();
    expect(screen.getByLabelText(/Procedure name/)).toHaveAttribute(
      "aria-invalid",
      "true",
    );
    expect(screen.queryByText("Duplicate keys")).not.toBeInTheDocument();
    expect(
      screen.queryByText("The act could not be saved"),
    ).not.toBeInTheDocument();
  });

  it("has a Cancel link back to the acts and no Reset", async () => {
    open("/acts/add");
    expect(
      await screen.findByRole("link", { name: "Cancel" }),
    ).toHaveAttribute("href", "/acts");
    expect(
      screen.queryByRole("button", { name: /Reset/ }),
    ).not.toBeInTheDocument();
    expect(
      screen.getByRole("heading", { level: 1, name: "Add act" }),
    ).toBeInTheDocument();
    expect(screen.getByText("Medical act guidelines")).toBeInTheDocument();
  });
});

describe("EditAct", () => {
  const openEdit = async () => {
    getActById.mockResolvedValue(act);
    open(`/acts/edit/${act._id}`);
    await screen.findByLabelText(/Procedure name/);
  };

  it("loads the act and shows its values", async () => {
    await openEdit();
    expect(getActById).toHaveBeenCalledWith({ params: { id: act._id } });
    expect(screen.getByLabelText(/Procedure name/)).toHaveValue("Scaling");
    expect(screen.getByLabelText(/Procedure cost/)).toHaveValue(80);
    expect(
      screen.getByRole("heading", { level: 1, name: "Edit act" }),
    ).toBeInTheDocument();
  });

  it("sends only the changed field", async () => {
    updateAct.mockResolvedValue("updated");
    const user = userEvent.setup();
    await openEdit();
    await type(user, /Procedure cost/, "95");
    await submit(user, "Save act");
    await waitFor(() => expect(updateAct).toHaveBeenCalledOnce());
    expect(updateAct.mock.calls[0][0]).toEqual({
      params: { id: act._id },
      body: { price: "95" },
    });
    expect(
      await screen.findByText("Successfully updated the act"),
    ).toBeInTheDocument();
  });

  it("shows a message with a way back and Try again when the act cannot be loaded", async () => {
    getActById.mockRejectedValue(new Error("offline"));
    open(`/acts/edit/${act._id}`);
    expect(
      await screen.findByRole("heading", {
        level: 1,
        name: "This act could not be loaded.",
      }),
    ).toBeInTheDocument();
    expect(
      screen.getByText(
        "Check your connection and try again. Your other acts are not affected.",
      ),
    ).toBeInTheDocument();
    expect(screen.getByRole("link", { name: "Back to acts" })).toHaveAttribute(
      "href",
      "/acts",
    );
    expect(screen.getByRole("button", { name: "Try again" })).toBeInTheDocument();
  });

  it("says when the act was removed meanwhile", async () => {
    getActById.mockRejectedValue(
      Object.assign(new Error("Request failed with status code 404"), {
        isAxiosError: true,
        response: { status: 404, data: { message: "Act not found" } },
      }),
    );
    open(`/acts/edit/${act._id}`);
    expect(
      await screen.findByRole("heading", {
        level: 1,
        name: "This act could not be found.",
      }),
    ).toBeInTheDocument();
    expect(screen.getByText("It may have been removed.")).toBeInTheDocument();
  });
});

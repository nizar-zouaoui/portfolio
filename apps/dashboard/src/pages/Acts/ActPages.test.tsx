import { screen, waitFor } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import Api from "sdks";
import { makeAct, paged } from "testing/fixtures";
import { renderRoutes } from "testing/render";
import { afterEach, describe, expect, it, vi } from "vitest";

import actRoutes from ".";

vi.mock("sdks", async () => (await import("testing/sdkMock")).sdkModule());

const addAct = vi.mocked(Api.medicalHistoriesSDK.addAct);
const updateAct = vi.mocked(Api.medicalHistoriesSDK.updateAct);
const getActById = vi.mocked(Api.medicalHistoriesSDK.getActById);

const act = makeAct();
const DESCRIPTION = "Removal of plaque and tartar from all the teeth.";

const open = (path: string) => {
  vi.mocked(Api.medicalHistoriesSDK.getActsPaginated).mockResolvedValue(
    paged([act]) as never,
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
  await type(user, /Procedure Name/, "Root canal");
  await type(user, /Procedure Description/, DESCRIPTION);
  await type(user, /Procedure Cost/, "120.50");
  await type(user, /Duration \(minutes\)/, "45");
};

const submit = (user: User, name = "Create Act") =>
  user.click(screen.getByRole("button", { name }));

afterEach(() => vi.clearAllMocks());

describe("AddAct", () => {
  it("posts the act and shows a toast", async () => {
    addAct.mockResolvedValue("created" as never);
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
    [/Procedure Name/, "ab", "Name must be at least 3 characters"],
    [
      /Procedure Name/,
      "Bad <name>",
      "Name can only contain letters, numbers, spaces, and basic punctuation",
    ],
    [
      /Procedure Description/,
      "too short",
      "Description must be at least 20 characters",
    ],
    [/Procedure Cost/, "-5", "Price cannot be negative"],
    [/Procedure Cost/, "100000", "Price is too high"],
    [/Procedure Cost/, "1.234", "Price can have maximum 2 decimal places"],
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
    expect(await screen.findByText("Something went wrong")).toBeInTheDocument();
  });
});

describe("EditAct", () => {
  const openEdit = async () => {
    getActById.mockResolvedValue(act as never);
    open(`/acts/edit/${act._id}`);
    await screen.findByLabelText(/Procedure Name/);
  };

  it("loads the act and shows its values", async () => {
    await openEdit();
    expect(getActById).toHaveBeenCalledWith({ params: { id: act._id } });
    expect(screen.getByLabelText(/Procedure Name/)).toHaveValue("Scaling");
    expect(screen.getByLabelText(/Procedure Cost/)).toHaveValue(80);
    expect(
      screen.getByRole("heading", { level: 1, name: "Edit act" }),
    ).toBeInTheDocument();
  });

  it("sends only the changed field", async () => {
    updateAct.mockResolvedValue("updated" as never);
    const user = userEvent.setup();
    await openEdit();
    await type(user, /Procedure Cost/, "95");
    await submit(user, "Update Act");
    await waitFor(() => expect(updateAct).toHaveBeenCalledOnce());
    expect(updateAct.mock.calls[0][0]).toEqual({
      params: { id: act._id },
      body: { price: "95" },
    });
    expect(
      await screen.findByText("Successfully updated the act"),
    ).toBeInTheDocument();
  });

  it("shows an error page when the act cannot be loaded", async () => {
    getActById.mockRejectedValue(new Error("404"));
    open(`/acts/edit/${act._id}`);
    expect(await screen.findByText("Failed to load data")).toBeInTheDocument();
  });
});

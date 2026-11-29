import { SortDirection } from "@nizar-repo/shared-types/PaginationTypes";
import { render, screen } from "@testing-library/react";
import { afterEach, describe, expect, it, vi } from "vitest";

import confirmDelete from "helpers/confirmDelete";
import generateApiMessage from "helpers/generateApiMessage";
import getInitalQueryParams from "helpers/getInitialQueryParams";
import hashPassword from "helpers/hashPassword";
import { omitUnchangedFormFields } from "helpers/omitUnchangedFormFields";

// A stand-in for an error the SDK recognises as an API error.
class FakeApiError extends Error {
  isApiError = true;
  constructor(public response?: { data?: unknown }) {
    super("fail");
  }
}
vi.mock("@nizar-repo/server-sdk", () => ({
  isApiError: (error: unknown) => error instanceof FakeApiError,
}));

afterEach(() => vi.restoreAllMocks());

describe("getInitalQueryParams", () => {
  it("defaults to the first page of ten, newest first", () => {
    expect(getInitalQueryParams(new URLSearchParams())).toEqual({
      page: 1,
      limit: 10,
      keyword: "",
      "sort-direction": SortDirection.desc,
      "sort-field": "createdAt",
    });
  });

  it("reads every value from the URL", () => {
    const params = new URLSearchParams(
      "page=3&limit=25&keyword=ann&sort-direction=asc&sort-field=fullName"
    );
    expect(getInitalQueryParams(params)).toEqual({
      page: 3,
      limit: 25,
      keyword: "ann",
      "sort-direction": "asc",
      "sort-field": "fullName",
    });
  });

  it("falls back to the first page for a page that is not a number", () => {
    expect(getInitalQueryParams(new URLSearchParams("page=abc")).page).toBe(1);
  });
});

describe("hashPassword", () => {
  it("returns the SHA-256 of the UTF-8 password in hexadecimal", async () => {
    expect(await hashPassword("abc")).toBe(
      "ba7816bf8f01cfea414140de5dae2223b00361a396177a9cb410ff61f20015ad"
    );
  });

  it("hashes non-ASCII passwords as UTF-8", async () => {
    expect(await hashPassword("é")).toHaveLength(64);
    expect(await hashPassword("é")).not.toBe(await hashPassword("e"));
  });
});

describe("omitUnchangedFormFields", () => {
  it("submits only the fields marked dirty", () => {
    const onSubmit = vi.fn();
    omitUnchangedFormFields<{ name: string; phone: string }>(
      { phone: true },
      onSubmit
    )({ name: "Amal", phone: "+21612345678" });
    expect(onSubmit).toHaveBeenCalledWith({ phone: "+21612345678" });
  });

  it("submits an empty object when nothing changed", () => {
    const onSubmit = vi.fn();
    omitUnchangedFormFields<{ name: string }>({}, onSubmit)({ name: "Amal" });
    expect(onSubmit).toHaveBeenCalledWith({});
  });
});

describe("confirmDelete", () => {
  it("asks with the name of what is deleted and returns the answer", () => {
    const confirm = vi.spyOn(window, "confirm").mockReturnValue(true);
    expect(confirmDelete('patient "Ann"')).toBe(true);
    expect(confirm).toHaveBeenCalledWith(
      'Delete patient "Ann"? This cannot be undone.'
    );
  });

  it("returns false when the user cancels", () => {
    vi.spyOn(window, "confirm").mockReturnValue(false);
    expect(confirmDelete("act")).toBe(false);
  });
});

describe("generateApiMessage", () => {
  const apiError = (data: unknown) => new FakeApiError({ data });

  it("says something went wrong for an error that is not from the API", () => {
    expect(generateApiMessage(new Error("x"))).toBe("Something went wrong");
  });

  it("says something went wrong when the API sent no body", () => {
    expect(generateApiMessage(new FakeApiError())).toBe(
      "Something went wrong"
    );
  });

  it("shows the message of the API", () => {
    render(<>{generateApiMessage(apiError({ message: "Not allowed" }))}</>);
    expect(screen.getByText("Not allowed")).toBeInTheDocument();
  });

  it("lists the invalid fields", () => {
    render(
      <>
        {generateApiMessage(
          apiError({
            message: "Validation failed",
            fields: [{ path: "email", msg: "Invalid email" }],
          })
        )}
      </>
    );
    expect(screen.getByText("email:")).toBeInTheDocument();
    expect(screen.getByText("Invalid email")).toBeInTheDocument();
  });
});

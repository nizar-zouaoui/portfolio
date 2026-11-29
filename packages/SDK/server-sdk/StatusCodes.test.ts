import { describe, expect, it } from "vitest";

import StatusCodes from "./StatusCodes";

describe("StatusCodes", () => {
  it("maps names to the numeric codes the APIs answer with", () => {
    expect(StatusCodes.OK).toBe(200);
    expect(StatusCodes.Created).toBe(201);
    expect(StatusCodes.Unauthorized).toBe(401);
    expect(StatusCodes.Forbidden).toBe(403);
    expect(StatusCodes["Not Found"]).toBe(404);
  });

  it("maps codes back to their names", () => {
    expect(StatusCodes[403]).toBe("Forbidden");
  });
});

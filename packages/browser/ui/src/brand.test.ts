import { describe, expect, it } from "vitest";

import { APP_DESCRIPTION, APP_NAME } from "./brand";
import * as ui from "../index";

describe("brand", () => {
  it("names the product", () => {
    expect(APP_NAME).toBe("Dentini");
    expect(APP_DESCRIPTION).not.toBe("");
  });

  it("is exported from the package entry together with the components", () => {
    expect(ui.APP_NAME).toBe(APP_NAME);
    expect(Object.keys(ui)).toEqual(
      expect.arrayContaining([
        "Button",
        "ControlledDataTable",
        "UncontrolledDataTable",
        "Input",
        "MultiSelect",
        "RadioInput",
        "Select",
        "Loader",
        "DarkModeProvider",
        "LegacyDarkMode",
        "ThemeSwitch",
        "useDarkMode",
      ])
    );
  });
});

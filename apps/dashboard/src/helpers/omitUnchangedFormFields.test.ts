import { describe, expect, it, vi } from "vitest";

import { omitUnchangedFormFields } from "helpers/omitUnchangedFormFields";

describe("omitUnchangedFormFields", () => {
  it("submits only the fields marked dirty", () => {
    const onSubmit = vi.fn();
    const submit = omitUnchangedFormFields<{ name: string; phone: string }>(
      { phone: true },
      onSubmit
    );

    submit({ name: "Amal", phone: "+21612345678" });

    expect(onSubmit).toHaveBeenCalledWith({ phone: "+21612345678" });
  });
});

// Registers the jest-dom matchers (toBeInTheDocument, toBeDisabled, ...) and
// unmounts rendered components after every test. Each browser workspace
// imports this from its own `vitest.setup.ts`, so that the matcher types are
// part of that workspace's TypeScript program.
import { cleanup } from "@testing-library/react";
import { afterEach } from "vitest";
import "@testing-library/jest-dom/vitest";

afterEach(() => {
  cleanup();
});

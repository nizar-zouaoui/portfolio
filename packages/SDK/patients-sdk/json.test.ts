import type {
  LeanPatientDocument,
  PatientJson,
  PatientRouteTypes,
} from "@nizar-repo/patients-types";
import type { Jsonified } from "@nizar-repo/server-sdk/json";
import { describe, expectTypeOf, it } from "vitest";

import type { PatientsSDK } from "./index";

/*
 * shared-types tests Jsonified with a stand-in id; this package sees a real
 * Mongo ObjectId (through patients-types), so the real case is checked here.
 */
describe("Jsonified with a real Mongo document (type level)", () => {
  it("turns a real Mongo ObjectId and a Date into strings", () => {
    expectTypeOf<Jsonified<LeanPatientDocument["_id"]>>().toEqualTypeOf<string>();
    expectTypeOf<PatientJson["_id"]>().toEqualTypeOf<string>();
    expectTypeOf<PatientJson["birthDate"]>().toEqualTypeOf<string>();
    expectTypeOf<PatientJson["archivedAt"]>().toEqualTypeOf<string | undefined>();
  });

  it("the SDK answers a patient as the named JSON type", () => {
    type Answer = Awaited<ReturnType<PatientsSDK["getPatientDataById"]>>;
    type Route = PatientRouteTypes["/patients/:id"]["GET"]["response"];
    expectTypeOf<Answer>().toEqualTypeOf<Jsonified<Route>>();
    expectTypeOf<Jsonified<LeanPatientDocument>>().toEqualTypeOf<PatientJson>();
  });
});

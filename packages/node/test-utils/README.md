# @nizar-repo/test-utils

Helpers for tests that need MongoDB. Used by the API integration tests (`*.int.test.ts`).

The database is the disposable container of `dev-env/docker-compose.test.yml`: `pnpm test:db:up` starts it on `127.0.0.1:27018` (data on `tmpfs`), `pnpm test:db:down` deletes it. It is separate from the development database on 27017.

## API

- `connectTestDatabase(mongoose)` connects the given Mongoose instance to a new database named `dc_test_<random>` on the test server and returns the name. Every test file calls it, so files get separate databases and can run in parallel. When nothing listens on the port it throws within about two seconds: `test database not reachable on 127.0.0.1:27018; run \`pnpm test:db:up\``.
- `dropTestDatabase(mongoose)` drops that database and disconnects. It only drops databases whose name starts with `dc_test_`.
- `testDatabaseUri(name)`, `TEST_DATABASE_HOST`, `TEST_DATABASE_PORT`, `TEST_DATABASE_USER`, `TEST_DATABASE_PASSWORD`, `TEST_DATABASE_PREFIX` for anything lower level. The credentials are test-only values and must match the compose file.

## The Mongoose singleton

Mongoose keeps its models and its connection on one object per installed copy. The helper does not depend on `mongoose`; you pass it the instance your workspace imports, which is the instance the models under test were registered on (the models import `mongoose` from the same workspace). A copy of Mongoose inside this package would connect a different object and the models would stay unconnected, so it never imports one.

## Example (`apps/APIs/medical-histories/src/models/acts.int.test.ts`)

```ts
import { connectTestDatabase, dropTestDatabase } from "@nizar-repo/test-utils";
import Acts from "models/acts";
import mongoose from "mongoose";
import { afterAll, beforeAll, expect, it } from "vitest";

beforeAll(() => connectTestDatabase(mongoose));
afterAll(() => dropTestDatabase(mongoose));

it("saves an act and reads it back", async () => {
  const created = await Acts.create({ name: "Scaling", price: 80 });
  expect(await Acts.findById(created._id).lean()).toMatchObject({
    name: "Scaling",
  });
});
```

A workspace using it declares `@nizar-repo/test-utils` as `workspace:*`, plus `mongoose`, `vitest` and `supertest` if it needs them.

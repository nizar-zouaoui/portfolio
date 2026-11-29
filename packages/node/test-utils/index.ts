/**
 * Helpers for tests that need MongoDB.
 *
 * The test database is a disposable container (dev-env/docker-compose.test.yml,
 * started with `pnpm test:db:up`) on 127.0.0.1:27018, separate from the
 * developer's database on 27017. Every test FILE gets its own uniquely named
 * database on it, so files can run in parallel, and drops it afterwards.
 *
 * This package does not depend on mongoose. Mongoose is a singleton per
 * installed copy and the models under test are registered on the copy their
 * own workspace resolves, so the caller passes in its own `mongoose` import:
 *
 *   import mongoose from "mongoose";
 *   beforeAll(() => connectTestDatabase(mongoose));
 *   afterAll(() => dropTestDatabase(mongoose));
 */
import { randomUUID } from "node:crypto";
import { connect as tcpConnect } from "node:net";

export const TEST_DATABASE_HOST = "127.0.0.1";
export const TEST_DATABASE_PORT = 27018;
// Test-only credentials of the disposable container. They are committed in
// dev-env/docker-compose.test.yml and protect nothing.
export const TEST_DATABASE_USER = "test-root";
export const TEST_DATABASE_PASSWORD = "test-only-password";

/** Every database this helper creates starts with this; only those are dropped. */
export const TEST_DATABASE_PREFIX = "dc_test_";

/** The part of a Mongoose instance that the helpers use. */
export interface MongooseLike {
  connect(
    uri: string,
    options?: { serverSelectionTimeoutMS?: number }
  ): Promise<unknown>;
  disconnect(): Promise<void>;
  connection: { name: string; dropDatabase(): Promise<unknown> };
}

export const testDatabaseUri = (databaseName: string): string =>
  `mongodb://${TEST_DATABASE_USER}:${TEST_DATABASE_PASSWORD}` +
  `@${TEST_DATABASE_HOST}:${TEST_DATABASE_PORT}/${databaseName}?authSource=admin`;

const unreachableMessage = () =>
  `test database not reachable on ${TEST_DATABASE_HOST}:${TEST_DATABASE_PORT}; run \`pnpm test:db:up\``;

/** Resolves when something accepts TCP connections on the test port. */
const assertReachable = (): Promise<void> =>
  new Promise((resolve, reject) => {
    const socket = tcpConnect({
      host: TEST_DATABASE_HOST,
      port: TEST_DATABASE_PORT,
    });
    const fail = () => {
      socket.destroy();
      reject(new Error(unreachableMessage()));
    };
    socket.setTimeout(1500, fail);
    socket.once("error", fail);
    socket.once("connect", () => {
      socket.destroy();
      resolve();
    });
  });

/**
 * Connects `mongoose` to a new, uniquely named database on the test server
 * and returns its name. Fails within about two seconds, with a one-line
 * message, when the server is not running.
 */
export const connectTestDatabase = async (
  mongoose: MongooseLike
): Promise<string> => {
  await assertReachable();
  const databaseName = `${TEST_DATABASE_PREFIX}${randomUUID().replace(/-/g, "").slice(0, 16)}`;
  try {
    await mongoose.connect(testDatabaseUri(databaseName), {
      serverSelectionTimeoutMS: 5000,
    });
  } catch (error) {
    throw new Error(
      `${unreachableMessage()} (${error instanceof Error ? error.message : String(error)})`,
      { cause: error }
    );
  }
  return databaseName;
};

/**
 * Drops the database `connectTestDatabase` created and disconnects. Refuses
 * to drop a database it did not create.
 */
export const dropTestDatabase = async (
  mongoose: MongooseLike
): Promise<void> => {
  const name = mongoose.connection.name;
  try {
    if (name?.startsWith(TEST_DATABASE_PREFIX)) {
      await mongoose.connection.dropDatabase();
    }
  } finally {
    await mongoose.disconnect();
  }
};

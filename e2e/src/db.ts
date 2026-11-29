/**
 * Direct access to the disposable test MongoDB (127.0.0.1:27018), for set-up
 * that has no UI or API (a legacy password digest), for checking server-side
 * effects, and for dropping the run's databases. It refuses any other server.
 */
import mongoose, { Connection } from "mongoose";

import {
  ApiName,
  DATABASE_NAME_PREFIX,
  databaseName,
  runId,
  TEST_DATABASE,
} from "./config";

const serverUri = () =>
  `mongodb://${TEST_DATABASE.host}:${TEST_DATABASE.port}/admin`;

export const connectTestServer = async (): Promise<Connection> => {
  const connection = mongoose.createConnection(serverUri(), {
    user: TEST_DATABASE.user,
    pass: TEST_DATABASE.password,
    authSource: "admin",
    serverSelectionTimeoutMS: 5000,
  });
  await connection.asPromise();
  const { host, port } = connection;
  if (host !== TEST_DATABASE.host || Number(port) !== TEST_DATABASE.port) {
    await connection.close();
    throw new Error(`connected to ${host}:${port}, not the test database`);
  }
  return connection;
};

export const withTestServer = async <T>(
  work: (connection: Connection) => Promise<T>
): Promise<T> => {
  const connection = await connectTestServer();
  try {
    return await work(connection);
  } finally {
    await connection.close();
  }
};

export const listDatabaseNames = (connection: Connection) =>
  connection
    .db!.admin()
    .listDatabases({ nameOnly: true })
    .then(({ databases }) => databases.map((d) => d.name));

/** Drops the databases whose name starts with `prefix` (an e2e run's own). */
export const dropDatabasesWithPrefix = async (
  connection: Connection,
  prefix: string
): Promise<string[]> => {
  if (!prefix.startsWith(DATABASE_NAME_PREFIX) || prefix.length <= DATABASE_NAME_PREFIX.length)
    throw new Error(`refusing to drop databases with prefix "${prefix}"`);
  const names = (await listDatabaseNames(connection)).filter((name) =>
    name.startsWith(prefix)
  );
  for (const name of names) await connection.useDb(name).dropDatabase();
  return names;
};

/** A collection of one of the current run's API databases. */
export const runCollection = (
  connection: Connection,
  api: ApiName,
  collection: string
) => connection.useDb(databaseName(runId(), api)).collection(collection);

export const toObjectId = (id: unknown) => new mongoose.Types.ObjectId(String(id));

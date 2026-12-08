import type { cookies } from "next/headers";
import type { NextResponse } from "next/server";

/** What `cookies()` of `next/headers` answers. */
export type CookieStore = Awaited<ReturnType<typeof cookies>>;
type ResponseCookie = NonNullable<ReturnType<NextResponse["cookies"]["get"]>>;
type RequestCookie = { name: string; value: string };
type Lookup = [name: string] | [cookie: { name: string }];

/** A stand-in for the cookie store of `next/headers`: it records what the code sets and deletes. */
export type SetCall = {
  name: string;
  value: string;
  options: {
    httpOnly?: boolean;
    secure?: boolean;
    expires?: Date;
    sameSite?: ResponseCookie["sameSite"];
    path?: string;
  };
};

export class FakeCookieStore implements CookieStore {
  values = new Map<string, string>();
  sets: SetCall[] = [];
  deleted: string[] = [];

  constructor(initial: Record<string, string> = {}) {
    for (const [name, value] of Object.entries(initial))
      this.values.set(name, value);
  }

  get size() {
    return this.values.size;
  }

  [Symbol.iterator]() {
    return this.getAll()
      .map((cookie): [string, RequestCookie] => [cookie.name, cookie])
      .values();
  }

  get(...args: Lookup) {
    const name = nameOf(args[0]);
    const value = this.values.get(name);
    return value === undefined ? undefined : { name, value };
  }

  getAll(...args: Lookup | []) {
    const only = args[0] === undefined ? undefined : nameOf(args[0]);
    return [...this.values]
      .filter(([name]) => only === undefined || name === only)
      .map(([name, value]) => ({ name, value }));
  }

  has(name: string) {
    return this.values.has(name);
  }

  toString() {
    return this.getAll()
      .map(({ name, value }) => `${name}=${value}`)
      .join("; ");
  }

  set(name: string, value: string, options?: SetCall["options"]): this;
  set(cookie: RequestCookie & SetCall["options"]): this;
  set(first: string | (RequestCookie & SetCall["options"]), second = "", third: SetCall["options"] = {}) {
    const { name, value, ...options } = typeof first === "string" ? { name: first, value: second, ...third } : first;
    this.values.set(name, value);
    this.sets.push({ name, value, options });
    return this;
  }

  delete(...args: [name: string] | [cookie: { name: string; secure?: boolean; path?: string }]) {
    const [cookie] = args;
    const name = nameOf(cookie);
    if (typeof cookie !== "string" && name.startsWith("__Host-") && (!cookie.secure || cookie.path !== "/"))
      throw new Error(`a __Host- cookie can only be deleted with Secure and Path=/: ${name}`);
    this.values.delete(name);
    this.deleted.push(name);
    return this;
  }

  setCall(name: string) {
    return this.sets.find((call) => call.name === name);
  }
}

const nameOf = (cookie: string | { name: string }) => (typeof cookie === "string" ? cookie : cookie.name);

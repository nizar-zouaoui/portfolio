/** A stand-in for the cookie store of `next/headers`. */
export type SetCall = {
  name: string;
  value: string;
  options: {
    httpOnly?: boolean;
    secure?: boolean;
    expires?: Date;
    sameSite?: string;
    path?: string;
  };
};

export class FakeCookieStore {
  values = new Map<string, string>();
  sets: SetCall[] = [];
  deleted: string[] = [];

  constructor(initial: Record<string, string> = {}) {
    for (const [name, value] of Object.entries(initial))
      this.values.set(name, value);
  }

  get(name: string) {
    const value = this.values.get(name);
    return value === undefined ? undefined : { name, value };
  }

  set(name: string, value: string, options: SetCall["options"] = {}) {
    this.values.set(name, value);
    this.sets.push({ name, value, options });
  }

  delete(cookie: string | { name: string; secure?: boolean; path?: string }) {
    const name = typeof cookie === "string" ? cookie : cookie.name;
    if (typeof cookie !== "string" && name.startsWith("__Host-") && (!cookie.secure || cookie.path !== "/"))
      throw new Error(`a __Host- cookie can only be deleted with Secure and Path=/: ${name}`);
    this.values.delete(name);
    this.deleted.push(name);
  }

  setCall(name: string) {
    return this.sets.find((call) => call.name === name);
  }
}

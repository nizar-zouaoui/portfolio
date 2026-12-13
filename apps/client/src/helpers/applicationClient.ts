/**
 * The browser's side of doctor applications: it only ever calls this app's
 * own /api/application route, which adds the session's token on the server
 * (a 401 is retried once after a renewal, helpers/sessionFetch).
 */
import {
  ApplicationBody,
  ApplicationInput,
  DoctorApplication,
  MyApplications,
} from "./applications";
import { fetchWithSession } from "./sessionFetch";

export const APPLICATION_ROUTE = "/api/application";

type ErrorBody = { message?: unknown; fields?: { path?: unknown; msg?: unknown }[] };

/** A readable message from an error answer: the API's message and its field errors. */
export const errorMessage = (body: unknown, fallback = "Something went wrong") => {
  const { message, fields } = (body && typeof body === "object" ? body : {}) as ErrorBody;
  const parts = Array.isArray(fields)
    ? fields.map((field) => `${String(field.path)}: ${String(field.msg)}`)
    : [];
  const text = typeof message === "string" && message ? message : fallback;
  return parts.length ? `${text} (${parts.join("; ")})` : text;
};

const readJson = async (response: Response): Promise<unknown> => {
  try {
    return await response.json();
  } catch {
    return undefined;
  }
};

export class ApplicationRequestError extends Error {
  constructor(
    message: string,
    public readonly status: number
  ) {
    super(message);
    this.name = "ApplicationRequestError";
  }
}

/** The signed-in account's applications, newest first. */
export const fetchMyApplications = async (): Promise<MyApplications> => {
  const response = await fetchWithSession(APPLICATION_ROUTE, { method: "GET" });
  const body = await readJson(response);
  if (!response.ok)
    throw new ApplicationRequestError(errorMessage(body), response.status);
  return body as MyApplications;
};

export type SendResult =
  | { ok: true; application: DoctorApplication }
  /** `fields`: the paths the API named in a 422 ("practiceName", "address.city"). */
  | { ok: false; status: number; message: string; fields?: string[] };

/** The field paths of an error answer. */
const fieldPaths = (body: unknown): string[] => {
  const { fields } = (body && typeof body === "object" ? body : {}) as ErrorBody;
  return Array.isArray(fields) ? fields.flatMap((field) => (typeof field?.path === "string" ? [field.path] : [])) : [];
};

/** Sends an application; never throws, so a failure can be shown and retried. */
export const sendApplication = async (body: ApplicationBody): Promise<SendResult> => {
  try {
    const response = await fetchWithSession(APPLICATION_ROUTE, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(body),
    });
    const answer = await readJson(response);
    if (response.ok) return { ok: true, application: answer as DoctorApplication };
    const fields = fieldPaths(answer);
    return {
      ok: false,
      status: response.status,
      message: errorMessage(answer),
      ...(fields.length > 0 && { fields }),
    };
  } catch {
    return {
      ok: false,
      status: 0,
      message: "The application could not be sent: check your connection.",
    };
  }
};

/**
 * An application the sign-up could not send, kept in this tab only
 * (sessionStorage) so the application page can show it pre-filled with the
 * reason. It holds the practice details, never a password or a token.
 */
export type ApplicationDraft = { values: ApplicationInput; message: string };

export const DRAFT_KEY = "dentini.applicationDraft";

export const saveDraft = (draft: ApplicationDraft) => {
  try {
    window.sessionStorage.setItem(DRAFT_KEY, JSON.stringify(draft));
  } catch {
    // Storage unavailable: the page then shows an empty form.
  }
};

export const readDraft = (): ApplicationDraft | null => {
  try {
    const raw = window.sessionStorage.getItem(DRAFT_KEY);
    if (!raw) return null;
    const draft = JSON.parse(raw) as ApplicationDraft;
    return draft && typeof draft === "object" && draft.values ? draft : null;
  } catch {
    return null;
  }
};

export const clearDraft = () => {
  try {
    window.sessionStorage.removeItem(DRAFT_KEY);
  } catch {
    // Nothing to clear.
  }
};

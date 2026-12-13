import { isApiError } from "@nizar-repo/server-sdk";

type ErrorField = { msg: string; path: string };

type ErrorData = {
  message?: string;
  fields?: ErrorField[];
};

/** The name of the errors of the Next app's own session routes (login, sign-up). */
export const SESSION_ROUTE_ERROR = "SessionRouteError";

/**
 * The answer of a refused call: an axios error of the SDKs, or an error of
 * the Next app's own session routes shaped the same way (`response.data`).
 */
const errorData = (error: unknown): ErrorData | undefined => {
  if (isApiError<ErrorData>(error)) return error.response?.data || undefined;
  if (!(error instanceof Error) || error.name !== SESSION_ROUTE_ERROR) return undefined;
  const data = (error as { response?: { data?: unknown } }).response?.data;
  return data && typeof data === "object" ? (data as ErrorData) : undefined;
};

/** The HTTP status of a refused call, when the server answered. */
export const apiErrorStatus = (error: unknown): number | undefined => {
  if (isApiError<ErrorData>(error)) return error.response?.status;
  if (!(error instanceof Error) || error.name !== SESSION_ROUTE_ERROR) return undefined;
  const status = (error as { response?: { status?: unknown } }).response?.status;
  return typeof status === "number" ? status : undefined;
};

/** The server's message of a refused call ("Patient not found"), if it sent one. */
export const apiErrorMessage = (error: unknown): string | undefined => {
  const message = errorData(error)?.message;
  return typeof message === "string" && message ? message : undefined;
};

/** The invalid fields the server named (a 400 or 422 answer), if any. */
export const apiErrorFields = (error: unknown): ErrorField[] =>
  (errorData(error)?.fields ?? []).filter(
    (field): field is ErrorField => typeof field?.msg === "string",
  );

/**
 * The patients API's answer to a patient whose full name, birth date and
 * phone number are already those of an active patient: a 400 "Duplicate
 * keys" naming the fields of the unique index.
 */
export const isDuplicateKeysError = (error: unknown) =>
  apiErrorStatus(error) === 400 &&
  (apiErrorMessage(error) ?? "").startsWith("Duplicate keys");

/**
 * What a toast says about a refused call: the server's message, and the
 * invalid fields under it. A plain string when the server named no field,
 * so the toast shows it as its title.
 */
export default function generateApiMessage(
  error: unknown
): string | React.ReactNode {
  const data = errorData(error);
  if (!data) return "Something went wrong";
  const message = data.message || "Something went wrong";
  if (!data.fields?.length) return message;

  return (
    <>
      <span className="block">{message}</span>
      <ul>
        {data.fields.map((field: ErrorField, index: number) => (
          <li key={index}>
            <span>{field.path}:</span> <span>{field.msg}</span>
          </li>
        ))}
      </ul>
    </>
  );
}

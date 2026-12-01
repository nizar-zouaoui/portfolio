"use client";

import { isApiError } from "@nizar-repo/server-sdk";

type ErrorData = {
  message?: string;
  fields?: { msg: string; path: string }[];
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

export default function generateApiMessage(
  error: unknown
): string | React.ReactNode {
  const data = errorData(error);
  if (!data) return "Something went wrong";

  return (
    <div>
      <p className="font-semibold w-">{data.message}</p>
      {data.fields && (
        <ul className="mt-2">
          {data.fields.map(
            (field: { msg: string; path: string }, index: number) => (
              <li key={index}>
                <span className="font-bold">{field.path}:</span>
                <span className="ml-1">{field.msg}</span>
              </li>
            )
          )}
        </ul>
      )}
    </div>
  );
}

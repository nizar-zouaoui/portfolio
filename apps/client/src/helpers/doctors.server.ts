// Server code only: the public doctor pages call the practices API's public
// routes from the server, without any token, so the pages work without
// JavaScript and can be indexed.
import { cache } from "react";

import ApiSDK, { isApiError } from "@nizar-repo/server-sdk";
import "server-only";

import { practicesBaseUrl } from "./applications.server";
import {
  DoctorSearch,
  PublicDoctor,
  PublicDoctorsPage,
  SEARCH_PAGE_SIZE,
  toPublicDoctor,
} from "./doctors";

/** How long a page waits for the practices API. */
export const PUBLIC_API_TIMEOUT_MS = 10_000;

export type DoctorSearchResult =
  | { ok: true; page: PublicDoctorsPage }
  | { ok: false };

const toPage = (raw: unknown, page: number): PublicDoctorsPage => {
  const source = (raw ?? {}) as Record<string, unknown>;
  const count = (value: unknown) => (typeof value === "number" ? value : 0);
  return {
    items: Array.isArray(source.items) ? source.items.map(toPublicDoctor) : [],
    totalCount: count(source.totalCount),
    totalPages: count(source.totalPages),
    currentPage: typeof source.currentPage === "number" ? source.currentPage : page,
    hasNextPage: source.hasNextPage === true,
    hasPreviousPage: source.hasPreviousPage === true,
  };
};

/**
 * One page of listed doctors matching the search. No token is sent: a new
 * SDK without one per call. A failure of any kind is `{ ok: false }`.
 */
export const searchDoctors = async ({
  city,
  q,
  page,
}: DoctorSearch): Promise<DoctorSearchResult> => {
  const api = new ApiSDK();
  try {
    const response = await api.api.get(`${practicesBaseUrl(api)}/public/doctors`, {
      params: {
        ...(city && { city }),
        ...(q && { q }),
        page,
        limit: SEARCH_PAGE_SIZE,
      },
      timeout: PUBLIC_API_TIMEOUT_MS,
    });
    return { ok: true, page: toPage(response.data, page) };
  } catch {
    return { ok: false };
  }
};

/**
 * The listed doctor with this slug, or null when the API answers 404 (not
 * listed, practice suspended, unknown). Any other failure throws, so the
 * page shows the error page rather than a false "not found". Cached per
 * request: the page and its metadata share one call.
 */
export const findDoctor = cache(async (slug: string): Promise<PublicDoctor | null> => {
  const api = new ApiSDK();
  try {
    const response = await api.api.get(
      `${practicesBaseUrl(api)}/public/doctors/${encodeURIComponent(slug)}`,
      { timeout: PUBLIC_API_TIMEOUT_MS }
    );
    return toPublicDoctor(response.data);
  } catch (error) {
    if (isApiError(error) && error.response?.status === 404) return null;
    throw error;
  }
});

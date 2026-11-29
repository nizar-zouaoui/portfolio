/**
 * Runtime validation utilities for shared types
 */

import { PaginationQuery, SortDirection } from "./PaginationTypes";

/** One rejected query parameter, in the shape express-validator reports. */
export interface QueryFieldError {
  type: "field";
  location: "query";
  path: string;
  value: unknown;
  msg: string;
}

export interface ValidationResult<T> {
  isValid: boolean;
  data?: T;
  errors: QueryFieldError[];
}

/** A validated pagination query: page and limit are always set. */
export type ValidPaginationQuery = PaginationQuery & {
  page: number;
  limit: number;
};

export const DEFAULT_PAGINATION_LIMITS = {
  MIN_LIMIT: 1,
  MAX_LIMIT: 100,
  DEFAULT_LIMIT: 10,
  MIN_PAGE: 1,
  MAX_PAGE: 10000,
  DEFAULT_PAGE: 1,
  MAX_KEYWORD_LENGTH: 100,
} as const;

export interface PaginationValidationOptions {
  /** Fields the caller may sort on; any other `sort-field` is rejected. */
  allowedSortFields?: readonly string[];
}

const isIntegerString = (value: unknown) =>
  (typeof value === "number" && Number.isInteger(value)) ||
  (typeof value === "string" && /^-?\d+$/.test(value.trim()));

/**
 * Validates pagination query parameters (`page`, `limit`, `sort-direction`,
 * `sort-field`, `keyword`) and fills in the default page and limit.
 */
export const validatePaginationQuery = (
  query: Record<string, unknown>,
  { allowedSortFields }: PaginationValidationOptions = {}
): ValidationResult<ValidPaginationQuery> => {
  const errors: QueryFieldError[] = [];
  const reject = (path: string, msg: string) =>
    errors.push({ type: "field", location: "query", path, value: query[path], msg });

  const result: ValidPaginationQuery = {
    page: DEFAULT_PAGINATION_LIMITS.DEFAULT_PAGE,
    limit: DEFAULT_PAGINATION_LIMITS.DEFAULT_LIMIT,
  };

  const integerParameter = (
    name: "limit" | "page",
    min: number,
    max: number
  ) => {
    const raw = query[name];
    if (raw === undefined) return;
    if (!isIntegerString(raw)) {
      reject(name, `${name} must be an integer`);
      return;
    }
    const value = Number(raw);
    if (value < min) reject(name, `${name} must be at least ${min}`);
    else if (value > max) reject(name, `${name} cannot exceed ${max}`);
    else result[name] = value;
  };

  integerParameter(
    "limit",
    DEFAULT_PAGINATION_LIMITS.MIN_LIMIT,
    DEFAULT_PAGINATION_LIMITS.MAX_LIMIT
  );
  integerParameter(
    "page",
    DEFAULT_PAGINATION_LIMITS.MIN_PAGE,
    DEFAULT_PAGINATION_LIMITS.MAX_PAGE
  );

  const sortDirection = query["sort-direction"];
  if (sortDirection !== undefined) {
    if (
      typeof sortDirection !== "string" ||
      !(Object.values(SortDirection) as string[]).includes(sortDirection)
    ) {
      reject(
        "sort-direction",
        `sort-direction must be one of: ${Object.values(SortDirection).join(", ")}`
      );
    } else {
      result["sort-direction"] = sortDirection as SortDirection;
    }
  }

  const sortField = query["sort-field"];
  if (sortField !== undefined) {
    if (typeof sortField !== "string" || sortField.length === 0) {
      reject("sort-field", "sort-field must be a non-empty string");
    } else if (allowedSortFields && !allowedSortFields.includes(sortField)) {
      reject(
        "sort-field",
        `sort-field must be one of: ${allowedSortFields.join(", ")}`
      );
    } else if (!allowedSortFields && !/^[a-zA-Z][a-zA-Z0-9_]*$/.test(sortField)) {
      reject("sort-field", "sort-field contains invalid characters");
    } else {
      result["sort-field"] = sortField;
    }
  }

  const keyword = query.keyword;
  if (keyword !== undefined) {
    if (typeof keyword !== "string") {
      reject("keyword", "keyword must be a string");
    } else if (keyword.length > DEFAULT_PAGINATION_LIMITS.MAX_KEYWORD_LENGTH) {
      reject(
        "keyword",
        `keyword cannot exceed ${DEFAULT_PAGINATION_LIMITS.MAX_KEYWORD_LENGTH} characters`
      );
    } else if (keyword.trim()) {
      result.keyword = keyword.trim();
    }
  }

  return {
    isValid: errors.length === 0,
    data: errors.length === 0 ? result : undefined,
    errors,
  };
};

/**
 * Escapes every regular expression metacharacter, so user input can be used
 * in `$regex` as a literal substring.
 */
export const escapeRegex = (input: string): string =>
  input.replace(/[.*+?^${}()|[\]\\/-]/g, "\\$&");

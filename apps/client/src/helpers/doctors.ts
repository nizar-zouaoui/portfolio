/**
 * The public doctor search, as the client sees it. The types and limits are
 * restated from @nizar-repo/practices-types (this app does not depend on
 * that package); the practices API's tests pin the same values.
 */

/** A doctor's practice as the public sees it. */
export type PublicDoctorPractice = {
  name: string;
  slug: string;
  city?: string;
  street?: string;
  postalCode?: string;
  country?: string;
  phoneNumber?: string;
};

/** A doctor as the public sees it: these keys only. */
export type PublicDoctor = {
  /**
   * The doctor's account id: the key of its booking info and free slots in
   * the medical-histories API (build step 5a).
   */
  doctorId: string;
  slug: string;
  displayName: string;
  title?: string;
  specialities: string[];
  languages: string[];
  bio?: string;
  practice: PublicDoctorPractice;
};

export type PublicDoctorsPage = {
  items: PublicDoctor[];
  totalCount: number;
  totalPages: number;
  currentPage: number;
  hasNextPage: boolean;
  hasPreviousPage: boolean;
};

/** The search state, as it lives in the page's address (?city=&q=&page=). */
export type DoctorSearch = { city: string; q: string; page: number };

/** The API's limits for the public search (PUBLIC_DOCTORS_LIMITS). */
export const SEARCH_TEXT_MAX = 100;
export const SEARCH_MAX_PAGE = 10000;
/** Results per page. */
export const SEARCH_PAGE_SIZE = 10;

const DOCTOR_KEYS = ["doctorId", "slug", "displayName", "title", "bio"] as const;
const PRACTICE_KEYS = [
  "name",
  "slug",
  "city",
  "street",
  "postalCode",
  "country",
  "phoneNumber",
] as const;

const text = (value: unknown) => (typeof value === "string" ? value : undefined);
const texts = (value: unknown) =>
  Array.isArray(value) ? value.filter((entry): entry is string => typeof entry === "string") : [];

/**
 * Copies only the public fields of a doctor answered by the API, so nothing
 * else could ever reach a page's props or HTML, even if the API sent more.
 */
export const toPublicDoctor = (raw: unknown): PublicDoctor => {
  const source = (raw ?? {}) as Record<string, unknown>;
  const practiceSource = (source.practice ?? {}) as Record<string, unknown>;
  const doctor: Record<string, unknown> = {};
  for (const key of DOCTOR_KEYS) {
    const value = text(source[key]);
    if (value !== undefined) doctor[key] = value;
  }
  const practice: Record<string, unknown> = {};
  for (const key of PRACTICE_KEYS) {
    const value = text(practiceSource[key]);
    if (value !== undefined) practice[key] = value;
  }
  return {
    ...(doctor as Pick<PublicDoctor, "doctorId" | "slug" | "displayName" | "title" | "bio">),
    doctorId: String(doctor.doctorId ?? ""),
    slug: String(doctor.slug ?? ""),
    displayName: String(doctor.displayName ?? ""),
    specialities: texts(source.specialities),
    languages: texts(source.languages),
    practice: {
      ...(practice as PublicDoctorPractice),
      name: String(practice.name ?? ""),
      slug: String(practice.slug ?? ""),
    },
  };
};

/** "Dr. Amira Ben Salah", or the name alone without a title. */
export const doctorName = ({ title, displayName }: Pick<PublicDoctor, "title" | "displayName">) =>
  title ? `${title} ${displayName}` : displayName;

/** A doctor page's description, from the public fields only. */
export const doctorDescription = (doctor: PublicDoctor, appName: string) => {
  const where = [doctor.practice.name, doctor.practice.city].filter(Boolean).join(", ");
  const what =
    doctor.specialities.length > 0 ? `Dentist (${doctor.specialities.join(", ")})` : "Dentist";
  return `${what} at ${where}. Address and phone number of the practice on ${appName}.`;
};

/** "12 Rue de Marseille, 1000 Tunis, Tunisia", from the parts that exist. */
export const practiceAddress = (practice: PublicDoctorPractice) =>
  [
    practice.street,
    [practice.postalCode, practice.city].filter(Boolean).join(" "),
    practice.country,
  ]
    .filter(Boolean)
    .join(", ");

type SearchParams = Record<string, string | string[] | undefined>;

const first = (value: string | string[] | undefined) =>
  Array.isArray(value) ? value[0] : value;

/**
 * The search state from the address's query: texts trimmed and cut to the
 * API's limit, the page a whole number from 1 (anything else is page 1).
 */
export const toDoctorSearch = (params: SearchParams): DoctorSearch => {
  const textParam = (name: string) =>
    (first(params[name]) ?? "").trim().slice(0, SEARCH_TEXT_MAX).trim();
  const rawPage = (first(params.page) ?? "").trim();
  const page = /^\d+$/.test(rawPage) ? Number(rawPage) : 1;
  return {
    city: textParam("city"),
    q: textParam("q"),
    page: page >= 1 && page <= SEARCH_MAX_PAGE ? page : 1,
  };
};

/** The address of a search: /doctors with only the non-empty parts, page 1 left out. */
export const doctorSearchHref = ({ city, q, page }: DoctorSearch) => {
  const query = new URLSearchParams();
  if (city) query.set("city", city);
  if (q) query.set("q", q);
  if (page > 1) query.set("page", String(page));
  const search = query.toString();
  return search ? `/doctors?${search}` : "/doctors";
};

/** The address of a doctor's page. */
export const doctorHref = (slug: string) => `/doctors/${encodeURIComponent(slug)}`;

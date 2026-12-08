import { Jsonified } from "@nizar-repo/shared-types/json";
import { PaginatedResult } from "@nizar-repo/shared-types/PaginationTypes";
import { FlattenMaps, HydratedDocument, Model, Types } from "mongoose";

/**
 * The limits of a doctor profile, shared by the API's validators and the
 * dashboard's form.
 */
export const DOCTOR_PROFILE_LIMITS = {
  /** Longest display name, after trimming. */
  DISPLAY_NAME_MAX: 100,
  /** Longest title ("Dr.", "Prof."), after trimming. */
  TITLE_MAX: 20,
  /** Most specialities or languages on one profile, after removing duplicates. */
  TAGS_MAX_COUNT: 10,
  /** Longest speciality or language, after trimming. */
  TAG_MAX_LENGTH: 50,
  /** Longest bio, after trimming. */
  BIO_MAX: 2000,
} as const;

/** The public search's own limits (GET /public/doctors). */
export const PUBLIC_DOCTORS_LIMITS = {
  /** Largest page a visitor may ask for. */
  MAX_LIMIT: 50,
  DEFAULT_LIMIT: 10,
  MAX_PAGE: 10000,
  /** Longest `city`, `q` or `speciality`. */
  MAX_TEXT_LENGTH: 100,
} as const;

/** What the doctor writes on its own profile. */
export interface IDoctorProfileContent {
  displayName: string;
  /** A short title shown before the name, such as "Dr.". */
  title?: string;
  specialities: string[];
  languages: string[];
  /** Plain text; never rendered as HTML. */
  bio?: string;
  /** Shown in the public doctor search (only while the practice is ACTIVE). */
  isListed: boolean;
}

export interface IDoctorProfile extends IDoctorProfileContent {
  /** The doctor's account (from its token, never from the body). */
  userId: string;
  /** The doctor's practice (from its token, never from the body). */
  practiceId: string;
  /**
   * Lower-case, URL-safe and unique. Derived from the display name when the
   * profile is created (numeric suffix on collision); never changed after.
   */
  slug: string;
}

export interface IDoctorProfileDocument extends IDoctorProfile {
  createdAt?: Date;
  updatedAt?: Date;
}
export type HydratedDoctorProfileDocument =
  HydratedDocument<IDoctorProfileDocument>;
export type LeanDoctorProfileDocument = FlattenMaps<IDoctorProfileDocument> & {
  _id: Types.ObjectId;
};

/** A doctor profile as the API's callers read it (JSON): the id and the dates are strings. */
export type DoctorProfileJson = Jsonified<LeanDoctorProfileDocument>;
export type DoctorProfileModel = Model<LeanDoctorProfileDocument>;

/**
 * PUT /doctor-profiles/mine. `displayName` is required; a field that is not
 * sent keeps its value (or its default on the first save); "" clears `title`
 * or `bio`. Anything else (slug, userId, practiceId...) is ignored.
 */
export type DoctorProfileMineBody = {
  displayName: string;
  title?: string;
  specialities?: string[];
  languages?: string[];
  bio?: string;
  isListed?: boolean;
};

/** The practice of a doctor as the public sees it. */
export type PublicDoctorPractice = {
  name: string;
  slug: string;
  city?: string;
  street?: string;
  postalCode?: string;
  country?: string;
  phoneNumber?: string;
};

/**
 * A doctor as the public sees it: these keys and no other (never an id, the
 * account, the listing flag, the practice status or timestamps).
 */
export type PublicDoctor = {
  /**
   * The doctor's account id, the key of its booking info and free slots in
   * the medical-histories API (GET /public/doctors/:doctorId/...).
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

/** GET /public/doctors. */
export type PublicDoctorsQuery = {
  city?: string;
  /** Matches the display name, a speciality or the practice name. */
  q?: string;
  /** One speciality, matched whole (case-insensitive). */
  speciality?: string;
  page?: number;
  limit?: number;
};

export type PublicDoctorsPage = PaginatedResult<PublicDoctor>;

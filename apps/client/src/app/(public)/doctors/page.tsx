import { APP_NAME } from "@nizar-repo/ui/src/brand";

import { Metadata } from "next";
import Link from "next/link";

import {
  doctorHref,
  doctorName,
  DoctorSearch,
  doctorSearchHref,
  PublicDoctor,
  SEARCH_TEXT_MAX,
  toDoctorSearch,
} from "helpers/doctors";
import { searchDoctors } from "helpers/doctors.server";

export const metadata: Metadata = {
  title: `Find a dentist - ${APP_NAME}`,
  description:
    "Search dentists by city, name or speciality, and see each dentist's practice, address and phone number.",
};

// Rendered on every request from the practices API (never at build time).
export const dynamic = "force-dynamic";

type Props = {
  searchParams: Promise<Record<string, string | string[] | undefined>>;
};

const inputClass =
  "block w-full rounded-lg px-4 py-3 text-base border border-neutral-300 bg-white text-neutral-900 dark:border-neutral-600 dark:bg-neutral-800 dark:text-neutral-100 focus:outline-hidden focus:ring-2 focus:ring-primary-500";

const SearchForm = ({ search }: { search: DoctorSearch }) => (
  // A plain GET form: the search lives in the address and works without JavaScript.
  <form action="/doctors" method="get" role="search" aria-label="Doctor search" className="unified-card p-6 grid grid-cols-1 md:grid-cols-[1fr_1fr_auto] gap-4 items-end">
    <div>
      <label htmlFor="doctor-search-city" className="block mb-2 text-sm font-medium text-gray-700 dark:text-gray-300">
        City
      </label>
      <input
        id="doctor-search-city"
        name="city"
        type="text"
        defaultValue={search.city}
        maxLength={SEARCH_TEXT_MAX}
        autoComplete="address-level2"
        placeholder="Tunis"
        className={inputClass}
      />
    </div>
    <div>
      <label htmlFor="doctor-search-q" className="block mb-2 text-sm font-medium text-gray-700 dark:text-gray-300">
        Name or speciality
      </label>
      <input
        id="doctor-search-q"
        name="q"
        type="search"
        defaultValue={search.q}
        maxLength={SEARCH_TEXT_MAX}
        placeholder="Orthodontics"
        className={inputClass}
      />
    </div>
    <button type="submit" className="unified-button-primary text-lg px-8 py-3 rounded-xl">
      Search
    </button>
  </form>
);

const Result = ({ doctor }: { doctor: PublicDoctor }) => (
  <li className="unified-card p-6">
    <h2 className="text-xl font-semibold text-gray-900 dark:text-white">
      <Link href={doctorHref(doctor.slug)} className="hover:text-primary-600 dark:hover:text-primary-400">
        {doctorName(doctor)}
      </Link>
    </h2>
    {doctor.specialities.length > 0 && (
      <p className="text-gray-700 dark:text-gray-300 mt-1">{doctor.specialities.join(", ")}</p>
    )}
    <p className="text-gray-600 dark:text-gray-400 mt-1">
      {[doctor.practice.name, doctor.practice.city].filter(Boolean).join(", ")}
    </p>
  </li>
);

const Pagination = ({
  search,
  currentPage,
  totalPages,
}: {
  search: DoctorSearch;
  currentPage: number;
  totalPages: number;
}) => {
  if (totalPages <= 1) return null;
  const linkClass = "unified-button-outline px-4 py-2 rounded-lg";
  return (
    <nav aria-label="Pages" className="flex items-center justify-between gap-4 mt-8">
      {currentPage > 1 ? (
        <Link href={doctorSearchHref({ ...search, page: currentPage - 1 })} className={linkClass} rel="prev">
          Previous page
        </Link>
      ) : (
        <span />
      )}
      <p className="text-gray-600 dark:text-gray-400">
        Page {currentPage} of {totalPages}
      </p>
      {currentPage < totalPages ? (
        <Link href={doctorSearchHref({ ...search, page: currentPage + 1 })} className={linkClass} rel="next">
          Next page
        </Link>
      ) : (
        <span />
      )}
    </nav>
  );
};

/** /doctors: the public doctor search, rendered on the server. */
export default async function DoctorsPage({ searchParams }: Props): Promise<React.JSX.Element> {
  const search = toDoctorSearch(await searchParams);
  const result = await searchDoctors(search);
  const filtered = Boolean(search.city || search.q);

  return (
    <main className="min-h-screen bg-linear-to-br/srgb from-primary-50 to-secondary-50 dark:from-gray-900 dark:to-gray-800">
      <section className="pt-24 pb-20 px-6">
        <div className="max-w-4xl mx-auto">
          <h1 className="text-4xl md:text-5xl font-bold text-gray-900 dark:text-white mb-4">
            Find a dentist
          </h1>
          <p className="text-lg text-gray-600 dark:text-gray-300 mb-8">
            Search by city, by name or by speciality. Each dentist&apos;s page shows the
            practice&apos;s address and phone number, and you can book a free time online
            when the practice offers it.
          </p>

          <SearchForm search={search} />

          <div className="mt-10" aria-live="polite">
            {!result.ok ? (
              <p role="alert" className="text-gray-700 dark:text-gray-300">
                The doctor search is not available right now. Please try again in a moment.
              </p>
            ) : result.page.totalCount === 0 ? (
              <div className="text-center py-12">
                <h2 className="text-2xl font-semibold text-gray-900 dark:text-white mb-2">
                  No dentist found
                </h2>
                <p className="text-gray-600 dark:text-gray-400">
                  {filtered
                    ? "No listed dentist matches this search. Try another city, a shorter name or another speciality."
                    : "No dentist is listed yet. Please come back later."}
                </p>
                {filtered && (
                  <Link href="/doctors" className="inline-block mt-4 text-primary-600 dark:text-primary-400 font-medium">
                    Show all dentists
                  </Link>
                )}
              </div>
            ) : (
              <>
                <p className="text-gray-600 dark:text-gray-400 mb-4">
                  {result.page.totalCount === 1
                    ? "1 dentist found"
                    : `${result.page.totalCount} dentists found`}
                </p>
                {result.page.items.length > 0 ? (
                  <ul aria-label="Dentists" className="space-y-4">
                    {result.page.items.map((doctor) => (
                      <Result key={doctor.slug} doctor={doctor} />
                    ))}
                  </ul>
                ) : (
                  <p className="text-gray-600 dark:text-gray-400">
                    This page is past the last result.{" "}
                    <Link href={doctorSearchHref({ ...search, page: 1 })} className="text-primary-600 dark:text-primary-400 font-medium">
                      Go to the first page
                    </Link>
                  </p>
                )}
                <Pagination
                  search={search}
                  currentPage={result.page.currentPage}
                  totalPages={result.page.totalPages}
                />
              </>
            )}
          </div>
        </div>
      </section>
    </main>
  );
}

"use client";

import {
  Button,
  ButtonLink,
  Card,
  DoctorCard,
  DoctorList,
  EmptyState,
  Field,
  Notice,
  PatientShellPage,
  TextField,
  useIsPhone,
  useLinkComponent,
} from "@nizar-repo/ui";

import { doctorHref, doctorName, DoctorSearch, doctorSearchHref, PublicDoctorsPage, SEARCH_TEXT_MAX } from "helpers/doctors";

type Props = {
  search: DoctorSearch;
  /** The answer of the practices API, or null when the search is not available. */
  page: PublicDoctorsPage | null;
};

export const SEARCH_UNAVAILABLE = "The doctor search is not available right now. Please try again in a moment.";

const SearchForm = ({ search, phone }: { search: DoctorSearch; phone: boolean }) => {
  const size = phone ? "lg" : "md";
  return (
    // A plain GET form: the search lives in the address and works without JavaScript.
    <form action="/doctors" method="get" role="search" aria-label="Doctor search">
      <Card className="grid gap-4 desktop:grid-cols-[minmax(0,1fr)_minmax(0,1fr)_auto] desktop:items-end">
        <Field id="doctor-search-city" label="City">
          <TextField
            id="doctor-search-city"
            name="city"
            type="text"
            size={size}
            icon="map-pin"
            defaultValue={search.city}
            maxLength={SEARCH_TEXT_MAX}
            autoComplete="address-level2"
            placeholder="Tunis"
          />
        </Field>
        <Field id="doctor-search-q" label="Name or speciality">
          <TextField
            id="doctor-search-q"
            name="q"
            type="search"
            size={size}
            icon="search"
            defaultValue={search.q}
            maxLength={SEARCH_TEXT_MAX}
            placeholder="Orthodontics"
          />
        </Field>
        <Button type="submit" icon="search" size={size} full={phone}>
          Search
        </Button>
      </Card>
    </form>
  );
};

const Pagination = ({ search, page }: { search: DoctorSearch; page: PublicDoctorsPage }) => {
  const Link = useLinkComponent();
  if (page.totalPages <= 1) return null;
  const { currentPage, totalPages } = page;
  return (
    <nav aria-label="Pages" className="mt-4 flex items-center justify-between gap-4">
      {currentPage > 1 ? (
        <ButtonLink as={Link} variant="secondary" icon="chevron-left" href={doctorSearchHref({ ...search, page: currentPage - 1 })} rel="prev">
          Previous page
        </ButtonLink>
      ) : (
        <span />
      )}
      <p className="text-ui text-text-muted m-0">
        Page {currentPage} of {totalPages}
      </p>
      {currentPage < totalPages ? (
        <ButtonLink as={Link} variant="secondary" href={doctorSearchHref({ ...search, page: currentPage + 1 })} rel="next">
          Next page
        </ButtonLink>
      ) : (
        <span />
      )}
    </nav>
  );
};

/** The results: the count and the list, an empty card, or the search's failure. */
const Results = ({ search, page, phone }: Props & { phone: boolean }) => {
  const Link = useLinkComponent();
  const size = phone ? "lg" : "md";
  if (!page) return <Notice tone="error" role="alert" title={SEARCH_UNAVAILABLE} />;

  const filtered = Boolean(search.city || search.q);
  if (page.totalCount === 0 || page.items.length === 0) {
    // Past the last page: the same card, leading to the first page.
    const pastTheEnd = page.totalCount > 0;
    const action = pastTheEnd ? (
      <ButtonLink as={Link} variant="secondary" size={size} full={phone} href={doctorSearchHref({ ...search, page: 1 })}>
        Go to the first page
      </ButtonLink>
    ) : filtered ? (
      <ButtonLink as={Link} variant="secondary" size={size} full={phone} href="/doctors">
        Show all dentists
      </ButtonLink>
    ) : undefined;
    return (
      <Card>
        <EmptyState icon="search" action={action}>
          {pastTheEnd
            ? "This page is past the last result."
            : filtered
              ? "No dentist matches this search. Try another city, a shorter name or another speciality."
              : "No dentist is listed yet. Please come back later."}
        </EmptyState>
      </Card>
    );
  }

  return (
    <>
      <p className="text-ui text-text-muted m-0 font-semibold">
        {page.totalCount === 1 ? "1 dentist found" : `${page.totalCount} dentists found`}
      </p>
      <DoctorList aria-label="Dentists">
        {page.items.map((doctor) => (
          <DoctorCard
            key={doctor.slug}
            name={doctorName(doctor)}
            href={doctorHref(doctor.slug)}
            specialities={doctor.specialities.length > 0 ? doctor.specialities : undefined}
            place={[doctor.practice.name, doctor.practice.city].filter(Boolean).join(", ") || undefined}
            phone={phone}
          />
        ))}
      </DoctorList>
      <Pagination search={search} page={page} />
    </>
  );
};

/** Find a dentist (boards f03-01, f03-01a, f03-01b, f03-02). */
const DoctorSearchView = ({ search, page }: Props) => {
  const phone = useIsPhone();
  return (
    <PatientShellPage width="reading" className="gap-6 desktop:gap-8">
      <div className="flex flex-col gap-3">
        <h1 className={`${phone ? "text-section-phone" : "text-section"} m-0`}>Find a dentist</h1>
        <p className={`${phone ? "text-body" : "text-intro"} text-text-muted m-0`}>
          Search by city, by name or by speciality. Each dentist&apos;s page shows the practice&apos;s address and
          phone number, and you can book a free time online when the practice offers it.
        </p>
      </div>
      <SearchForm search={search} phone={phone} />
      <div aria-live="polite" className="flex flex-col gap-4">
        <Results search={search} page={page} phone={phone} />
      </div>
    </PatientShellPage>
  );
};

export default DoctorSearchView;

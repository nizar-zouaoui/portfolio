import { APP_NAME } from "@nizar-repo/ui/src/brand";

import { Metadata } from "next";

import { toDoctorSearch } from "helpers/doctors";
import { searchDoctors } from "helpers/doctors.server";

import DoctorSearchView from "./DoctorSearchView";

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

/** /doctors: the public doctor search, asked on the server and shown by DoctorSearchView. */
export default async function DoctorsPage({ searchParams }: Props): Promise<React.JSX.Element> {
  const search = toDoctorSearch(await searchParams);
  const result = await searchDoctors(search);
  return <DoctorSearchView search={search} page={result.ok ? result.page : null} />;
}

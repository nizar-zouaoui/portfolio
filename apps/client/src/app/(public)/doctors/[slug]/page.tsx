import { APP_NAME } from "@nizar-repo/ui/src/brand";

import { Metadata } from "next";
import { notFound } from "next/navigation";

import { parseDoctorPreselection } from "helpers/booking";
import { doctorDescription, doctorName } from "helpers/doctors";
import { findDoctor } from "helpers/doctors.server";
import { findBookingInfo } from "helpers/patientApi.server";

import DoctorView from "./DoctorView";

// Rendered on every request: a suspended practice's doctors disappear at once.
export const dynamic = "force-dynamic";

type Props = {
  params: Promise<{ slug: string }>;
  /** ?act=&at=: a choice to show again (coming back from a later step). */
  searchParams?: Promise<Record<string, string | string[] | undefined>>;
};

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const doctor = await findDoctor((await params).slug);
  if (!doctor) return { title: `Doctor not found - ${APP_NAME}` };
  return {
    title: `${doctorName(doctor)} - ${APP_NAME}`,
    description: doctorDescription(doctor, APP_NAME),
  };
}

/**
 * /doctors/[slug]: a listed doctor's public page; anything else is the 404
 * page (not-found.tsx), and a failure of the practices API is the error page
 * (error.tsx). When the doctor can be booked online (the public booking
 * information answers), it offers "Book an appointment"; otherwise the
 * practice's address and phone only.
 */
export default async function DoctorPage({ params, searchParams }: Props): Promise<React.JSX.Element> {
  const doctor = await findDoctor((await params).slug);
  if (!doctor) notFound();
  const bookingInfo = doctor.doctorId ? await findBookingInfo(doctor.doctorId) : null;
  const preselect = parseDoctorPreselection((await searchParams) ?? {});

  return <DoctorView doctor={doctor} bookingInfo={bookingInfo} preselect={preselect} />;
}

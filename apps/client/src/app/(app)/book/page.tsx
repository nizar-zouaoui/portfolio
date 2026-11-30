import { APP_NAME } from "@nizar-repo/ui/src/brand";
import BookingConfirmation from "Components/Booking/BookingConfirmation";

import { Metadata } from "next";
import Link from "next/link";

import { doctorChoiceHref, parseBookingChoice } from "helpers/booking";
import { findDoctor } from "helpers/doctors.server";
import { findBookingInfo } from "helpers/patientApi.server";

// The doctor, the acts and online booking may change at any time.
export const dynamic = "force-dynamic";

export const metadata: Metadata = {
  title: `Confirm your booking - ${APP_NAME}`,
  description: `Confirm an appointment with a dentist on ${APP_NAME}.`,
};

type Props = { searchParams: Promise<Record<string, string | string[] | undefined>> };

const Shell = ({ children }: { children: React.ReactNode }) => (
  <main className="min-h-screen bg-linear-to-br/srgb from-primary-50 to-secondary-50 dark:from-gray-900 dark:to-gray-800 flex justify-center px-6 py-12">
    <div className="w-full max-w-2xl space-y-8">
      <h1 className="text-3xl font-bold text-gray-900 dark:text-white">Book an appointment</h1>
      {children}
    </div>
  </main>
);

const Unavailable = ({ message, href, label }: { message: string; href: string; label: string }) => (
  <Shell>
    <div className="unified-card p-8 space-y-4">
      <p role="alert" className="text-gray-900 dark:text-white">
        {message}
      </p>
      <Link href={href} className="text-primary-600 dark:text-primary-400 font-medium">
        {label}
      </Link>
    </div>
  </Shell>
);

/**
 * /book?doctor=<slug>&act=<act id>&at=<UTC instant>: the confirmation step
 * of the choice made on a doctor's page. Signed-in accounts only (the proxy
 * sends anyone else to the login page with this address as the return path).
 * Every part of the choice is checked again here: the address may be old or
 * edited by hand. Whether the time is still free is the API's to say.
 */
export default async function BookPage({ searchParams }: Props): Promise<React.JSX.Element> {
  const choice = parseBookingChoice(await searchParams);
  if (!choice)
    return (
      <Unavailable
        message="This booking link is not valid. Pick a time on a dentist's page."
        href="/doctors"
        label="Find a dentist"
      />
    );

  const doctor = await findDoctor(choice.slug);
  if (!doctor)
    return (
      <Unavailable
        message="This dentist is not available for online booking any more."
        href="/doctors"
        label="Find a dentist"
      />
    );

  const info = await findBookingInfo(doctor.doctorId);
  const act = info?.acts.find((entry) => entry.id === choice.actId);
  if (!info || !act)
    return (
      <Unavailable
        message="This booking is not available any more. Pick a reason and a time again, or call the practice."
        href={doctorChoiceHref(doctor.slug)}
        label="Back to the dentist's page"
      />
    );

  return (
    <Shell>
      <BookingConfirmation doctor={doctor} act={act} timezone={info.timezone} at={choice.at} />
    </Shell>
  );
}

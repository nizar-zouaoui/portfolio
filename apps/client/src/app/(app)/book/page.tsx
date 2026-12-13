import { APP_NAME } from "@nizar-repo/ui/src/brand";
import BookingConfirmation from "Components/Booking/BookingConfirmation";
import { BookingUnavailable, BookLayout } from "Components/Booking/BookPage";

import { Metadata } from "next";

import { parseBookingChoice } from "helpers/booking";
import { findDoctor } from "helpers/doctors.server";
import { findBookingInfo } from "helpers/patientApi.server";

// The doctor, the acts and online booking may change at any time.
export const dynamic = "force-dynamic";

export const metadata: Metadata = {
  title: `Confirm your booking - ${APP_NAME}`,
  description: `Confirm an appointment with a dentist on ${APP_NAME}.`,
};

type Props = { searchParams: Promise<Record<string, string | string[] | undefined>> };

/**
 * /book?doctor=<slug>&act=<act id>&at=<UTC instant>: the confirmation step
 * of the choice made on a doctor's page. Signed-in accounts only (the proxy
 * sends anyone else to the login page with this address as the return path).
 * Every part of the choice is checked again here: the address may be old or
 * edited by hand. Whether the time is still free is the API's to say.
 */
export default async function BookPage({ searchParams }: Props): Promise<React.JSX.Element> {
  const choice = parseBookingChoice(await searchParams);
  if (!choice) return <BookingUnavailable reason={{ kind: "invalid" }} />;

  const doctor = await findDoctor(choice.slug);
  if (!doctor) return <BookingUnavailable reason={{ kind: "doctor-gone" }} />;

  const info = await findBookingInfo(doctor.doctorId);
  const act = info?.acts.find((entry) => entry.id === choice.actId);
  if (!info || !act) return <BookingUnavailable reason={{ kind: "booking-gone", slug: doctor.slug }} />;

  return (
    <BookLayout>
      <BookingConfirmation doctor={doctor} act={act} timezone={info.timezone} at={choice.at} />
    </BookLayout>
  );
}

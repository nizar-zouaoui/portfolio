"use client";
import { useId } from "react";

import {
  Card,
  CardBody,
  CardHeader,
  CardRow,
  DoctorProfileHeader,
  Notice,
  PatientShellPage,
  useIsPhone,
} from "@nizar-repo/ui";
import BookingSection from "Components/Booking/BookingSection";

import { BookingInfo } from "helpers/booking";
import { doctorName, practiceAddress, PublicDoctor } from "helpers/doctors";

type Props = {
  doctor: PublicDoctor;
  /** The public booking information, or null: no online booking for this dentist. */
  bookingInfo: BookingInfo | null;
  preselect: { actId?: string; at?: string };
};

export const NOT_GIVEN = "Not given";
export const NO_ONLINE_BOOKING =
  "This dentist does not take online bookings on Dentini. Call the practice to make an appointment.";

const list = (items: string[]) => (items.length > 0 ? items.join(", ") : NOT_GIVEN);
const telHref = (phone: string) => `tel:${phone.replace(/[^0-9+]/g, "")}`;

/** "About": specialities, languages and the bio (plain text: React escapes it). */
const AboutCard = ({ doctor }: { doctor: PublicDoctor }) => {
  const id = useId();
  return (
    <Card as="section" padding="none" aria-labelledby={id}>
      <CardHeader title="About" titleId={id} headingLevel={2} />
      <CardBody as="div">
        <dl className="m-0">
          <CardRow term="Specialities">{list(doctor.specialities)}</CardRow>
          <CardRow term="Languages">{list(doctor.languages)}</CardRow>
        </dl>
        {doctor.bio && (
          <p className="text-body text-text-muted m-0 mt-3.5 whitespace-pre-line">{doctor.bio}</p>
        )}
      </CardBody>
    </Card>
  );
};

/** The practice: its address and phone number. */
const PracticeCard = ({ doctor }: { doctor: PublicDoctor }) => {
  const id = useId();
  const { practice } = doctor;
  const address = practiceAddress(practice);
  return (
    <Card as="section" padding="none" aria-labelledby={id}>
      <CardHeader title={practice.name} titleId={id} headingLevel={2} />
      <CardBody>
        {address && <CardRow term="Address">{address}</CardRow>}
        <CardRow term="Phone">
          {practice.phoneNumber ? (
            <a href={telHref(practice.phoneNumber)} className="dn-link">
              {practice.phoneNumber}
            </a>
          ) : (
            NOT_GIVEN
          )}
        </CardRow>
      </CardBody>
    </Card>
  );
};

/**
 * A listed dentist's page (boards f03-03 to f03-03e): the profile header,
 * "About" and the practice, and "Book an appointment" when the dentist takes
 * online bookings (otherwise a Notice saying to call the practice). On a
 * phone the booking comes right after the header.
 */
const DoctorView = ({ doctor, bookingInfo, preselect }: Props) => {
  const phone = useIsPhone();
  const { practice } = doctor;
  const place = [practice.name, practice.city].filter(Boolean).join(", ");
  return (
    <PatientShellPage className="gap-5 desktop:gap-8">
      <DoctorProfileHeader
        name={doctorName(doctor)}
        specialities={doctor.specialities.length > 0 ? doctor.specialities : undefined}
        place={place || undefined}
        phoneNumber={practice.phoneNumber || undefined}
        backHref="/doctors"
        phone={phone}
      />
      <div className="grid items-start gap-5 desktop:grid-cols-[minmax(0,5fr)_minmax(0,7fr)] desktop:gap-8">
        <div className="flex min-w-0 flex-col gap-5 desktop:gap-6">
          <AboutCard doctor={doctor} />
          <PracticeCard doctor={doctor} />
        </div>
        <div className="min-w-0 max-desktop:order-first">
          {bookingInfo ? (
            <BookingSection
              doctor={{ doctorId: doctor.doctorId, slug: doctor.slug }}
              info={bookingInfo}
              preselect={preselect}
            />
          ) : (
            <Notice as="section" aria-label="Book an appointment" tone="info" title={NO_ONLINE_BOOKING} />
          )}
        </div>
      </div>
    </PatientShellPage>
  );
};

export default DoctorView;

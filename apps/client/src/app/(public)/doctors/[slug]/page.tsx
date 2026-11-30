import { APP_NAME } from "@nizar-repo/ui/src/brand";

import { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";

import { doctorDescription, doctorName, practiceAddress } from "helpers/doctors";
import { findDoctor } from "helpers/doctors.server";

// Rendered on every request: a suspended practice's doctors disappear at once.
export const dynamic = "force-dynamic";

type Props = { params: Promise<{ slug: string }> };

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const doctor = await findDoctor((await params).slug);
  if (!doctor) return { title: `Doctor not found - ${APP_NAME}` };
  return {
    title: `${doctorName(doctor)} - ${APP_NAME}`,
    description: doctorDescription(doctor, APP_NAME),
  };
}

const Detail = ({ label, children }: { label: string; children: React.ReactNode }) => (
  <div>
    <dt className="text-sm font-medium text-gray-500 dark:text-gray-400">{label}</dt>
    <dd className="text-gray-900 dark:text-white mt-1">{children}</dd>
  </div>
);

/** /doctors/[slug]: a listed doctor's public page; anything else is the 404 page. */
export default async function DoctorPage({ params }: Props): Promise<React.JSX.Element> {
  const doctor = await findDoctor((await params).slug);
  if (!doctor) notFound();
  const { practice } = doctor;
  const address = practiceAddress(practice);

  return (
    <main className="min-h-screen bg-linear-to-br/srgb from-primary-50 to-secondary-50 dark:from-gray-900 dark:to-gray-800">
      <section className="pt-24 pb-20 px-6">
        <div className="max-w-3xl mx-auto space-y-8">
          <Link href="/doctors" className="text-primary-600 dark:text-primary-400 font-medium">
            ← Back to the doctor search
          </Link>

          <header>
            <h1 className="text-4xl md:text-5xl font-bold text-gray-900 dark:text-white mb-3">
              {doctorName(doctor)}
            </h1>
            {doctor.specialities.length > 0 && (
              <p className="text-xl text-gray-700 dark:text-gray-300">
                {doctor.specialities.join(", ")}
              </p>
            )}
          </header>

          <div className="unified-card p-8 space-y-6">
            <dl className="grid grid-cols-1 sm:grid-cols-2 gap-6">
              <Detail label="Specialities">
                {doctor.specialities.length > 0 ? doctor.specialities.join(", ") : "Not given"}
              </Detail>
              <Detail label="Languages">
                {doctor.languages.length > 0 ? doctor.languages.join(", ") : "Not given"}
              </Detail>
            </dl>
            {doctor.bio && (
              <section aria-labelledby="doctor-bio">
                <h2 id="doctor-bio" className="text-lg font-semibold text-gray-900 dark:text-white mb-2">
                  About
                </h2>
                {/* Plain text: React escapes it; line breaks are kept by CSS. */}
                <p className="text-gray-700 dark:text-gray-300 whitespace-pre-line">{doctor.bio}</p>
              </section>
            )}
          </div>

          <section aria-labelledby="doctor-practice" className="unified-card p-8 space-y-4">
            <h2 id="doctor-practice" className="text-2xl font-semibold text-gray-900 dark:text-white">
              {practice.name}
            </h2>
            <dl className="space-y-4">
              {address && <Detail label="Address">{address}</Detail>}
              {practice.phoneNumber && (
                <Detail label="Phone">
                  <a
                    href={`tel:${practice.phoneNumber.replace(/[^0-9+]/g, "")}`}
                    className="text-primary-600 dark:text-primary-400 font-medium"
                  >
                    {practice.phoneNumber}
                  </a>
                </Detail>
              )}
            </dl>
            <p className="text-sm text-gray-600 dark:text-gray-400">
              Online booking is coming to {APP_NAME}. For now, call the practice to make an
              appointment.
            </p>
          </section>
        </div>
      </section>
    </main>
  );
}

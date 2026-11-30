import { APP_DESCRIPTION, APP_NAME } from "@nizar-repo/ui/src/brand";

import { Metadata } from "next";
import Link from "next/link";

export const metadata: Metadata = {
  title: APP_NAME,
  description: APP_DESCRIPTION,
};

type Feature = { title: string; text: string; icon: string; tone: string };

/** What a patient can do, today and soon. */
const PATIENT_FEATURES: Feature[] = [
  {
    title: "Find a dentist near you",
    text: "Search by city, by the dentist's name or by a speciality such as orthodontics.",
    icon: "M21 21l-6-6m2-5a7 7 0 11-14 0 7 7 0 0114 0z",
    tone: "primary",
  },
  {
    title: "See the profile",
    text: "Each dentist's page shows their specialities, the languages they speak, a short bio, and the practice's address and phone number.",
    icon: "M16 7a4 4 0 11-8 0 4 4 0 018 0zM12 14a7 7 0 00-7 7h14a7 7 0 00-7-7z",
    tone: "secondary",
  },
  {
    title: "Book online",
    text: "Pick a reason and a free time on the dentist's page and you are booked at once. See your appointments and cancel online until the practice's deadline.",
    icon: "M8 7V3m8 4V3m-9 8h10M5 21h14a2 2 0 002-2V7a2 2 0 00-2-2H5a2 2 0 00-2 2v12a2 2 0 002 2z",
    tone: "success",
  },
];

/** What a dentist gets. */
const DENTIST_FEATURES: Feature[] = [
  {
    title: "Patients",
    text: "Every patient's record in one place, with their appointment and treatment history.",
    icon: "M17 20h5v-2a3 3 0 00-5.356-1.857M17 20H7m10 0v-2c0-.656-.126-1.283-.356-1.857M7 20H2v-2a3 3 0 015.356-1.857M7 20v-2c0-.656.126-1.283.356-1.857m0 0a5.002 5.002 0 019.288 0M15 7a3 3 0 11-6 0 3 3 0 016 0zm6 3a2 2 0 11-4 0 2 2 0 014 0zM7 10a2 2 0 11-4 0 2 2 0 014 0z",
    tone: "primary",
  },
  {
    title: "Acts",
    text: "A catalogue of the treatments you perform, each with its price, reused in every appointment.",
    icon: "M9 5H7a2 2 0 00-2 2v12a2 2 0 002 2h10a2 2 0 002-2V7a2 2 0 00-2-2h-2M9 5a2 2 0 002 2h2a2 2 0 002-2M9 5a2 2 0 012-2h2a2 2 0 012 2m-6 9l2 2 4-4",
    tone: "secondary",
  },
  {
    title: "Appointments and payments",
    text: "Each visit with its time, the acts performed, the tooth numbers, the confirmed price and whether it is paid, pending or free.",
    icon: "M12 8c-1.657 0-3 .895-3 2s1.343 2 3 2 3 .895 3 2-1.343 2-3 2m0-8c1.11 0 2.08.402 2.599 1M12 8V7m0 1v8m0 0v1m0-1c-1.11 0-2.08-.402-2.599-1M21 12a9 9 0 11-18 0 9 9 0 0118 0z",
    tone: "success",
  },
  {
    title: "Be found by patients",
    text: "Write a public profile and list it in the doctor search, so patients in your city can find your practice.",
    icon: "M17.657 16.657L13.414 20.9a1.998 1.998 0 01-2.827 0l-4.244-4.243a8 8 0 1111.314 0zM15 11a3 3 0 11-6 0 3 3 0 016 0z",
    tone: "primary",
  },
];

// Literal class names, so Tailwind finds them in this file.
const TONES: Record<string, { box: string; icon: string }> = {
  primary: { box: "bg-primary-100 dark:bg-primary-900", icon: "text-primary-600" },
  secondary: { box: "bg-secondary-100 dark:bg-secondary-900", icon: "text-secondary-600" },
  success: { box: "bg-success-100 dark:bg-success-900", icon: "text-success-600" },
};

const FeatureCard = ({ title, text, icon, tone }: Feature) => (
  <div className="unified-card p-8 text-center">
    <div
      className={`w-16 h-16 ${TONES[tone].box} rounded-2xl flex items-center justify-center mx-auto mb-4`}
    >
      <svg
        aria-hidden="true"
        className={`w-8 h-8 ${TONES[tone].icon}`}
        fill="none"
        stroke="currentColor"
        viewBox="0 0 24 24"
      >
        <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d={icon} />
      </svg>
    </div>
    <h3 className="text-xl font-semibold text-gray-900 dark:text-white mb-3">{title}</h3>
    <p className="text-gray-600 dark:text-gray-300">{text}</p>
  </div>
);

export default function Page(): React.JSX.Element {
  return (
    <main className="min-h-screen bg-linear-to-br/srgb from-primary-50 to-secondary-50 dark:from-gray-900 dark:to-gray-800">
      {/* Hero Section */}
      <section className="pt-32 pb-20 px-6">
        <div className="max-w-7xl mx-auto text-center">
          <div className="mb-8">
            <h1 className="text-5xl md:text-7xl font-bold text-gray-900 dark:text-white mb-6 leading-tight md:leading-none">
              Welcome to{" "}
              <span className="bg-linear-to-r/srgb from-primary-600 to-secondary-600 bg-clip-text text-transparent">
                {APP_NAME}
              </span>
            </h1>
            <p className="text-xl md:text-2xl text-gray-600 dark:text-gray-300 max-w-3xl mx-auto leading-relaxed md:leading-8">
              {APP_DESCRIPTION}
            </p>
            <p className="text-lg text-gray-600 dark:text-gray-300 max-w-3xl mx-auto mt-4">
              Patients find a dentist and see the practice&apos;s details. Dentists run
              their practice and can be found by patients.
            </p>
          </div>

          <div className="flex flex-col sm:flex-row gap-4 justify-center items-center">
            <a
              href="#for-patients"
              className="unified-button-primary text-lg px-8 py-4 rounded-xl"
            >
              I am a patient
            </a>
            <a
              href="#for-dentists"
              className="unified-button-outline text-lg px-8 py-4 rounded-xl"
            >
              I am a dentist
            </a>
          </div>
        </div>
      </section>

      {/* For patients */}
      <section
        id="for-patients"
        aria-labelledby="for-patients-heading"
        className="py-20 px-6 bg-white dark:bg-gray-900"
      >
        <div className="max-w-7xl mx-auto">
          <div className="text-center mb-12">
            <h2
              id="for-patients-heading"
              className="text-4xl font-bold text-gray-900 dark:text-white mb-4"
            >
              For patients
            </h2>
            <p className="text-xl text-gray-600 dark:text-gray-300 max-w-2xl mx-auto">
              Look for a dentist near you and know who they are before you call. No
              account is needed to search.
            </p>
          </div>
          <div className="grid grid-cols-1 md:grid-cols-3 gap-8 max-w-5xl mx-auto">
            {PATIENT_FEATURES.map((feature) => (
              <FeatureCard key={feature.title} {...feature} />
            ))}
          </div>
          <div className="text-center mt-12">
            <Link
              href="/doctors"
              className="unified-button-primary text-lg px-8 py-4 rounded-xl"
            >
              Find a dentist
            </Link>
          </div>
        </div>
      </section>

      {/* For dentists */}
      <section
        id="for-dentists"
        aria-labelledby="for-dentists-heading"
        className="py-20 px-6"
      >
        <div className="max-w-7xl mx-auto">
          <div className="text-center mb-12">
            <h2
              id="for-dentists-heading"
              className="text-4xl font-bold text-gray-900 dark:text-white mb-4"
            >
              For dentists
            </h2>
            <p className="text-xl text-gray-600 dark:text-gray-300 max-w-2xl mx-auto">
              Your patients, your acts, your appointments and their payments in one
              place, and a public profile so patients can find you.
            </p>
          </div>
          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-8">
            {DENTIST_FEATURES.map((feature) => (
              <FeatureCard key={feature.title} {...feature} />
            ))}
          </div>
          <div className="unified-card p-8 lg:p-12 mt-12 max-w-3xl mx-auto text-center">
            <h3 className="text-2xl font-bold text-gray-900 dark:text-white mb-4">
              Bring your practice to {APP_NAME}
            </h3>
            <p className="text-gray-600 dark:text-gray-300 mb-8">
              Sign up, choose &quot;I am a dentist&quot; and give your practice&apos;s
              details and your licence number. An administrator reviews your
              application; once it is approved, your practice opens in the dashboard.
            </p>
            <div className="flex flex-col sm:flex-row gap-3 justify-center">
              <Link
                href="/sign-up"
                className="unified-button-primary text-lg px-8 py-3 rounded-lg"
              >
                Sign up as a dentist
              </Link>
              <Link
                href="/login"
                className="unified-button-outline text-lg px-8 py-3 rounded-lg"
              >
                Sign In
              </Link>
            </div>
            {/* The dashboard is a separate app behind the same gateway, not a Next route. */}
            <a
              href="/dashboard"
              className="inline-block text-sm text-primary-600 hover:text-primary-500 dark:text-primary-400 dark:hover:text-primary-300 font-medium transition-colors mt-4"
            >
              Go to the dashboard
            </a>
          </div>
        </div>
      </section>
    </main>
  );
}

import Link from "next/link";

/**
 * The 404 page of /doctors/[slug]: an unknown slug, a doctor who is not
 * listed and one whose practice is suspended all look the same.
 */
export default function DoctorNotFound(): React.JSX.Element {
  return (
    <main className="min-h-screen bg-linear-to-br/srgb from-primary-50 to-secondary-50 dark:from-gray-900 dark:to-gray-800">
      <section className="pt-32 pb-20 px-6">
        <div className="max-w-xl mx-auto text-center">
          <h1 className="text-4xl font-bold text-gray-900 dark:text-white mb-4">
            Doctor not found
          </h1>
          <p className="text-lg text-gray-600 dark:text-gray-300 mb-8">
            This page does not exist, or the dentist is not listed in the doctor search at the
            moment.
          </p>
          <Link href="/doctors" className="unified-button-primary text-lg px-8 py-4 rounded-xl">
            Search for a dentist
          </Link>
        </div>
      </section>
    </main>
  );
}

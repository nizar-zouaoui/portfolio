/** A centred heading and sentence, for pages that cannot show their form. */
export const Notice = ({ title, text }: { title: string; text: string }) => (
  <div className="max-w-xl mx-auto px-6 py-16 text-center">
    <h1 className="text-2xl font-bold text-gray-900 dark:text-white mb-2">{title}</h1>
    <p className="text-gray-600 dark:text-gray-400">{text}</p>
  </div>
);

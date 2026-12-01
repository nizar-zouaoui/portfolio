/** A centred heading and sentence, for pages that cannot show their form. */
export const PageMessage = ({ title, text }: { title: string; text: string }) => (
  <div className="content-reading py-10 text-center">
    <h1 className="page-title mb-2">{title}</h1>
    <p className="page-description">{text}</p>
  </div>
);

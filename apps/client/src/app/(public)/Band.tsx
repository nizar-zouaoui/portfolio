import { cx } from "@nizar-repo/ui/src/utils/classNames";

type BandProps = React.HTMLAttributes<HTMLElement> & {
  /** The ground: `bg` or `surface` (a surface band has a line above and below). */
  ground?: "bg" | "surface";
  /** The content's width: the page's (1200 with its sides) or reading text (768). */
  width?: "max" | "reading";
  /** "roomy" (96 above and below on a desktop, the default) or "compact" (64). */
  pad?: "roomy" | "compact";
};

/**
 * A full-width band of the landing and About us pages (brand book, "Layout:
 * the patient site"): bands alternate `bg` and `surface`, 96px above and
 * below on a desktop, 32px 20px on a phone, the content centred.
 */
const Band = ({ ground = "bg", width = "max", pad = "roomy", className, children, ...rest }: BandProps) => (
  <section
    className={cx(ground === "surface" ? "bg-surface border-y border-border" : "bg-bg", className)}
    {...rest}
  >
    <div
      className={cx(
        "mx-auto box-border px-5 py-8 desktop:px-8",
        pad === "roomy" ? "desktop:py-24" : "desktop:py-16",
        width === "max"
          ? "max-w-content-max"
          : "max-w-[calc(var(--content-reading)+2*var(--space-20))] desktop:max-w-[calc(var(--content-reading)+2*var(--space-32))]",
      )}
    >
      {children}
    </div>
  </section>
);

export default Band;

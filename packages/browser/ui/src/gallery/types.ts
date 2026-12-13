import type { ReactElement } from "react";

/**
 * One instance of a preview that the gallery does not compare as it is, with
 * the reason. Every exception is listed in the report of the work package
 * that adds it, and removed as soon as its reason is gone.
 */
export type GalleryException = {
  /** The instance, counted from 0 in the preview's document order. */
  index: number;
  /** One line: why the component cannot (yet) render the preview's markup. */
  reason: string;
  /**
   * The differences that are accepted: each entry is the start of a
   * difference as the comparer reports it (its path, for example
   * `div.dn-taginput > div.dn-taginput__box > span.dn-taginput__tag[0] > button`).
   * The instance is still compared and every other difference fails. Without
   * `allow`, the instance is not compared at all.
   */
  allow?: readonly string[];
};

/**
 * A component's gallery: the React elements that must render the instances
 * of its preview (`docs/design/previews/<Name>.html`), one element per
 * instance, in the preview's document order.
 */
export type Gallery = {
  /**
   * The root class of an instance (`dn-button`), or several when the preview
   * shows the component's parts on their own (`["dn-badge", "dn-badge-group"]`).
   * An element nested inside another instance is part of that instance.
   */
  root: string | readonly string[];
  /** The preview's name when it is not the gallery file's (`Button.gallery.tsx` reads `Button.html`). */
  preview?: string;
  /** One element per instance, built only with the shared components. */
  items: readonly ReactElement[];
  exceptions?: readonly GalleryException[];
};

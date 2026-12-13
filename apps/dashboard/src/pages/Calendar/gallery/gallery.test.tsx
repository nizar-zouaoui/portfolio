/**
 * Conformance of the Calendar's parts to their approved markup
 * (`docs/design/previews/Calendar.html`), through the ui package's harness.
 */
import { describeGallery } from "@nizar-repo/ui/src/gallery/harness";

import { gallery } from "./Calendar.gallery";

describeGallery("Calendar", gallery);

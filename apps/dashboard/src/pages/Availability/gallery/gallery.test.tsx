/**
 * Conformance of the dashboard's WorkingHours to its approved markup
 * (`docs/design/previews/WorkingHours.html`), through the ui package's harness.
 */
import { describeGallery } from "@nizar-repo/ui/src/gallery/harness";

import { gallery } from "./WorkingHours.gallery";

describeGallery("WorkingHours", gallery);

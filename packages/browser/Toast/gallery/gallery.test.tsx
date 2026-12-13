/**
 * Conformance of the Toast to its approved markup
 * (`docs/design/previews/Toast.html`), through the ui package's harness.
 */
import { describeGallery } from "@nizar-repo/ui/src/gallery/harness";

import { gallery } from "./Toast.gallery";

describeGallery("Toast", gallery);

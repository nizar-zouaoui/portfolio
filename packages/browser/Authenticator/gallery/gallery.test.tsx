/**
 * Conformance of the sign-in, sign-up and new-password cards to their
 * approved markup (`docs/design/previews/AuthForm.html`), through the ui
 * package's harness.
 */
import { describeGallery } from "@nizar-repo/ui/src/gallery/harness";

import { gallery } from "./AuthForm.gallery";

describeGallery("AuthForm", gallery);

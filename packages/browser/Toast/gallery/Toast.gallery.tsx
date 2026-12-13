// The Toast gallery: compared with docs/design/previews/Toast.html by the ui
// package's harness (see gallery.test.tsx next to it).
import type { Gallery } from "@nizar-repo/ui/src/gallery/types";

import { ToastView } from "..";

const noop = () => {};

const cancelled = <ToastView type="success" message="Appointment cancelled" onClose={noop} />;
const sent = <ToastView type="info" message="Application sent" onClose={noop} />;
const tooMany = (
  <ToastView type="warning" message="Too many requests." text="Wait a moment and try again." onClose={noop} />
);
const freeTimes = (
  <ToastView
    type="error"
    message="The free times could not be loaded."
    text="Try again later or call the practice."
    onClose={noop}
  />
);

/** The stack as the page draws it, without the fixed position of the live stack. */
const Stack = ({ children }: { children: React.ReactNode }) => <div className="dn-toast-stack">{children}</div>;

export const gallery: Gallery = {
  root: ["dn-toast", "dn-toast-stack"],
  items: [
    cancelled,
    sent,
    tooMany,
    freeTimes,
    // A stack of two, the close button hovered
    <Stack>
      <ToastView type="success" message="Patient saved" onClose={noop} closeClassName="is-hover" />
      {sent}
    </Stack>,
    // On a phone
    <Stack>{freeTimes}</Stack>,
    // Dark theme
    cancelled,
    tooMany,
    freeTimes,
    sent,
  ],
};

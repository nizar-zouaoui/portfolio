import { Link } from "react-router";

import { Button, ButtonLink, Loader } from "@nizar-repo/ui";

import PageMessage from "components/PageMessage";

import usePhoneSize from "./usePhoneSize";

/**
 * Pieces shared by the practice set-up pages (Practice, Public profile,
 * Working hours, Booking settings) and the administrator's lists and
 * application page: the states every one of them draws the same way
 * (boards f13-01c, f13-01d, f13-01e, f14-01c).
 */

/** The account is in no practice (board f13-01c): the page is this one message. */
export const NoPracticeMessage = ({ text }: { text: string }) => (
  <PageMessage tone="info" title="No practice" text={text} plain />
);

/**
 * A page that could not be loaded (board f13-01d, f14-01c): what happened
 * and "Try again", which asks again.
 */
export const LoadFailedMessage = ({
  title,
  text,
  onRetry,
}: {
  title: string;
  text: string;
  onRetry: () => void;
}) => {
  const { size } = usePhoneSize();
  return (
    <PageMessage
      tone="error"
      title={title}
      text={text}
      plain
      actions={
        <Button type="button" icon="restore" size={size} onClick={onRetry}>
          Try again
        </Button>
      }
    />
  );
};

/** The page's loader inside the frame (board f13-01e). */
export const PageLoading = () => <Loader />;

/** The way back of a set-up form (proposal "Cancel"): to the dashboard's home. */
export const CancelLink = () => (
  <ButtonLink as={Link} to="/" variant="secondary">
    Cancel
  </ButtonLink>
);

import { useLocation, useNavigate } from "react-router";

import { Button, ButtonLink, useIsPhone, useLinkComponent } from "@nizar-repo/ui";

import PageMessage from "components/PageMessage";

export type RouteErrorProps = {
  /** "This act could not be loaded." */
  title?: string;
  /** What to do: "Check your connection and try again. Your other acts are not affected." */
  text?: string;
  /** The way back: "/acts". */
  backHref?: string;
  /** "Back to acts". */
  backLabel?: string;
};

/**
 * The router's failure element (`errorElement`), inside the frame: a
 * PageMessage that says what could not be loaded, with a way back and "Try
 * again", which opens the same address again (its loader runs again).
 * Every route has it by default (AppRouter); a page route gives its own
 * words: `errorElement: <RouteError title="This act could not be loaded."
 * text="..." backHref="/acts" backLabel="Back to acts" />`.
 */
const RouteError = ({
  title = "This page could not be loaded.",
  text = "Check your connection and try again.",
  backHref = "/",
  backLabel = "Back to Home",
}: RouteErrorProps) => {
  const navigate = useNavigate();
  const location = useLocation();
  const phone = useIsPhone();
  const size = phone ? "lg" : "md";
  return (
    <PageMessage
      tone="error"
      icon="x-circle"
      headingLevel={1}
      title={title}
      text={text}
      actions={
        <>
          <ButtonLink as={useLinkComponent()} href={backHref} variant="secondary" size={size} full={phone}>
            {backLabel}
          </ButtonLink>
          <Button
            type="button"
            size={size}
            full={phone}
            onClick={() => void navigate(location, { replace: true })}
          >
            Try again
          </Button>
        </>
      }
    />
  );
};

export default RouteError;

import { APP_NAME } from "@nizar-repo/ui/src/brand";
import Notice from "@nizar-repo/ui/src/components/Notice";
import { PatientShellPage } from "@nizar-repo/ui/src/components/PatientShell";
import Login from "Components/Auth/Login";
import PageHead from "Components/Auth/PageHead";

import { Metadata } from "next";

import { returnPathFrom } from "helpers/returnPath";

import { bookingNoticeText } from "./bookingNotice";

export const metadata: Metadata = {
  title: `Sign in - ${APP_NAME}`,
  description: `Sign in to ${APP_NAME} to see your appointments or open your dashboard.`,
};

type Props = { searchParams?: Promise<Record<string, string | string[] | undefined>> };

/**
 * /login (flow f02). ?next= (a same-site path, validated) is carried to the
 * sign-up link and followed after login. Coming from a booking (next=/book),
 * the page says so above the card (f03-04).
 */
const LoginPage = async ({ searchParams }: Props) => {
  const next = returnPathFrom((await searchParams) ?? {});
  const booking = await bookingNoticeText(next);
  return (
    <PatientShellPage width="form">
      {booking ? (
        <>
          <PageHead title="Sign in" hidden />
          <Notice tone="info" title="Sign in to book this time">
            {booking}
          </Notice>
        </>
      ) : (
        <PageHead title={APP_NAME} sub="Sign in to see your appointments or open your dashboard." />
      )}
      <Login next={next} />
    </PatientShellPage>
  );
};

export default LoginPage;

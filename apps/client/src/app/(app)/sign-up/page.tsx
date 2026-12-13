import { APP_NAME } from "@nizar-repo/ui/src/brand";
import { PatientShellPage } from "@nizar-repo/ui/src/components/PatientShell";
import PageHead from "Components/Auth/PageHead";
import SignUp from "Components/Auth/SignUp";

import { Metadata } from "next";

import { returnPathFrom } from "helpers/returnPath";

export const metadata: Metadata = {
  title: `Sign up - ${APP_NAME}`,
  description: `Create a ${APP_NAME} account to book appointments or to run your practice.`,
};

type Props = { searchParams?: Promise<Record<string, string | string[] | undefined>> };

/** /sign-up (flow f01). ?next= (a same-site path, validated) is carried to the login link and followed after sign-up. */
const SignUpPage = async ({ searchParams }: Props) => {
  const next = returnPathFrom((await searchParams) ?? {});
  return (
    <PatientShellPage width="form">
      <PageHead title={APP_NAME} sub="Create an account to book appointments or to run your practice." />
      <SignUp next={next} />
    </PatientShellPage>
  );
};

export default SignUpPage;

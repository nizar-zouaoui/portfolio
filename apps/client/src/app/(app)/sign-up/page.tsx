import { APP_NAME } from "@nizar-repo/ui/src/brand";
import SignUp from "Components/Auth/SignUp";

import { Metadata } from "next";

import { loginHref, returnPathFrom } from "helpers/returnPath";

export const metadata: Metadata = {
  title: `Create Account - ${APP_NAME}`,
  description: `Create your ${APP_NAME} account to manage patients, acts and appointments.`,
};

type Props = { searchParams?: Promise<Record<string, string | string[] | undefined>> };

/** ?next= (a same-site path, validated) is carried to the login link and followed after sign-up. */
const SignUpPage = async ({ searchParams }: Props) => {
  const next = returnPathFrom((await searchParams) ?? {});
  return (
    <main className="min-h-screen bg-linear-to-br/srgb from-primary-50 to-secondary-50 dark:from-gray-900 dark:to-gray-800 flex items-center justify-center px-6 py-12">
      <div className="w-full max-w-lg">
        {/* Header */}
        <div className="text-center mb-8">
          <h1 className="text-3xl font-bold text-gray-900 dark:text-white mb-2">
            {APP_NAME}
          </h1>
          <p className="text-gray-600 dark:text-gray-400">
            Create an account to manage your clinic
          </p>
        </div>

        {/* Sign Up Form */}
        <SignUp />

        {/* Footer */}
        <div className="text-center mt-8">
          <p className="text-sm text-gray-600 dark:text-gray-400">
            Already have an account?{" "}
            <a
              href={loginHref(next)}
              className="text-primary-600 hover:text-primary-500 dark:text-primary-400 dark:hover:text-primary-300 font-medium transition-colors"
            >
              Sign in here
            </a>
          </p>
        </div>
      </div>
    </main>
  );
};

export default SignUpPage;

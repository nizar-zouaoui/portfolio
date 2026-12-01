import { APP_NAME } from "@nizar-repo/ui/src/brand";
import Login from "Components/Auth/Login";

import { Metadata } from "next";

import { returnPathFrom, signUpHref } from "helpers/returnPath";

export const metadata: Metadata = {
  title: `Sign in - ${APP_NAME}`,
  description: `Sign in to ${APP_NAME} to manage patients, acts and appointments.`,
};

type Props = { searchParams?: Promise<Record<string, string | string[] | undefined>> };

/** ?next= (a same-site path, validated) is carried to the sign-up link and followed after login. */
const LoginPage = async ({ searchParams }: Props) => {
  const next = returnPathFrom((await searchParams) ?? {});
  return (
    <main className="min-h-screen bg-linear-to-br/srgb from-primary-50 to-secondary-50 dark:from-gray-900 dark:to-gray-800 flex items-center justify-center px-6 py-12">
      <div className="content-form">
        {/* Header */}
        <div className="text-center mb-8">
          <h1 className="page-title mb-2">
            {APP_NAME}
          </h1>
          <p className="page-description">
            Sign in to access your clinic dashboard
          </p>
        </div>

        {/* Login Form */}
        <Login />

        {/* Footer */}
        <div className="text-center mt-8">
          <p className="text-sm text-gray-600 dark:text-gray-400">
            Don&apos;t have an account?{" "}
            <a
              href={signUpHref(next)}
              className="text-primary-600 hover:text-primary-500 dark:text-primary-300 dark:hover:text-primary-300 font-medium transition-colors"
            >
              Sign up here
            </a>
          </p>
        </div>
      </div>
    </main>
  );
};

export default LoginPage;

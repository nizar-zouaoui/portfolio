import { Controller, FormProvider } from "react-hook-form";
import { FaUserMd } from "react-icons/fa";

import { DOCTOR_PROFILE_LIMITS } from "@nizar-repo/practices-types";
import { Button, Input, Loader } from "@nizar-repo/ui";
import Icons from "@nizar-repo/ui/src/components/Icons";
import useAccess from "contexts/AuthContext/useAccess";
import usePageHeaderInit from "contexts/PageHeaderContext/usePageHeaderInit";

import SEOHelmet from "components/SEO";
import TagInput from "components/TagInput";

import { WRITE_OWN_PRACTICE } from "helpers/clinicAccess";

import {
  LISTING_EXPLANATION,
  publicProfileUrl,
  SUGGESTED_LANGUAGES,
  SUGGESTED_SPECIALITIES,
} from "./profileOptions";
import useDoctorProfile from "./useDoctorProfile";

const {
  DISPLAY_NAME_MAX,
  TITLE_MAX,
  TAGS_MAX_COUNT,
  TAG_MAX_LENGTH,
  BIO_MAX,
} = DOCTOR_PROFILE_LIMITS;

const Notice = ({ title, text }: { title: string; text: string }) => (
  <div className="max-w-xl mx-auto px-6 py-16 text-center">
    <h1 className="text-2xl font-bold text-gray-900 dark:text-white mb-2">{title}</h1>
    <p className="text-gray-600 dark:text-gray-400">{text}</p>
  </div>
);

/**
 * The doctor's public profile: display name, title, specialities,
 * languages, bio and whether it is listed in the public doctor search.
 * Editable with WRITE on PRACTICES; the account needs a practice.
 */
const PublicProfile = () => {
  usePageHeaderInit({
    title: "Public profile",
    description: "What patients see about you in the doctor search.",
    icon: <FaUserMd />,
  });
  const { can, practiceId } = useAccess();
  const canEdit = can(WRITE_OWN_PRACTICE);
  const hasPractice = Boolean(practiceId);
  const { profile, isNew, isLoading, loadFailed, formMethods, onSubmit, isSaving } =
    useDoctorProfile({ enabled: hasPractice });

  if (!hasPractice)
    return (
      <Notice
        title="No practice"
        text="Your account is not in a practice yet, so it cannot have a public profile. An administrator places accounts in a practice."
      />
    );
  if (loadFailed)
    return <Notice title="Public profile" text="The profile could not be loaded." />;
  if (isLoading || (!profile && !isNew)) return <Loader />;

  const control = formMethods.control;
  const bioError = formMethods.formState.errors.bio?.message;
  const listedError = formMethods.formState.errors.isListed?.message;

  return (
    <div className="max-w-2xl mx-auto px-6 py-8">
      <SEOHelmet description="Your public profile" title="Public profile - Dashboard" />
      <FormProvider {...formMethods}>
        <form onSubmit={onSubmit} className="unified-form-container" noValidate>
          <div className="unified-form-header">
            <FaUserMd className="w-8 h-8 text-primary-600" />
            <div className="grow">
              <h2 className="text-2xl font-bold text-gray-900 dark:text-white">
                {profile ? profile.displayName : "Create your public profile"}
              </h2>
              {profile ? (
                <p className="text-gray-600 dark:text-gray-400">
                  Public web address:{" "}
                  <a
                    href={publicProfileUrl(profile.slug)}
                    className="font-mono text-primary-600 dark:text-primary-400 underline break-all"
                  >
                    {publicProfileUrl(profile.slug)}
                  </a>
                  {!profile.isListed && " (visible only while the profile is listed)"}
                </p>
              ) : (
                <p className="text-gray-600 dark:text-gray-400">
                  Your profile gets its public web address when you save it.
                </p>
              )}
            </div>
          </div>

          <div className="space-y-6">
            <Input
              control={control}
              name="displayName"
              label="Display Name"
              autoComplete="name"
              disabled={!canEdit}
              rules={{
                validate: (value) =>
                  String(value).trim().length > 0 || "Display name is required",
                maxLength: {
                  value: DISPLAY_NAME_MAX,
                  message: `Display name must not exceed ${DISPLAY_NAME_MAX} characters`,
                },
              }}
            />
            <Input
              control={control}
              name="title"
              label="Title"
              placeholder="Dr."
              autoComplete="honorific-prefix"
              disabled={!canEdit}
              helpText="Shown before your name, for example Dr."
              rules={{
                maxLength: {
                  value: TITLE_MAX,
                  message: `Title must not exceed ${TITLE_MAX} characters`,
                },
              }}
            />
            <TagInput
              control={control}
              name="specialities"
              label="Specialities"
              itemLabel="speciality"
              suggestions={SUGGESTED_SPECIALITIES}
              maxCount={TAGS_MAX_COUNT}
              maxLength={TAG_MAX_LENGTH}
              disabled={!canEdit}
              helpText={`Pick from the suggestions or type your own; at most ${TAGS_MAX_COUNT}.`}
            />
            <TagInput
              control={control}
              name="languages"
              label="Languages"
              itemLabel="language"
              suggestions={SUGGESTED_LANGUAGES}
              maxCount={TAGS_MAX_COUNT}
              maxLength={TAG_MAX_LENGTH}
              disabled={!canEdit}
              helpText="The languages you speak with patients."
            />

            <div className="space-y-1">
              <label
                htmlFor="bio-input"
                className="block mb-2 text-sm font-medium text-neutral-700 dark:text-neutral-300"
              >
                Bio
              </label>
              <Controller
                name="bio"
                control={control}
                rules={{
                  maxLength: {
                    value: BIO_MAX,
                    message: `Bio must not exceed ${BIO_MAX} characters`,
                  },
                }}
                render={({ field }) => (
                  <textarea
                    id="bio-input"
                    {...field}
                    rows={6}
                    disabled={!canEdit}
                    aria-invalid={!!bioError}
                    aria-describedby={bioError ? "bio-error" : "bio-help"}
                    className="block w-full rounded-lg px-3 py-2 text-sm border border-neutral-300 bg-white text-neutral-900 dark:border-neutral-600 dark:bg-neutral-800 dark:text-neutral-100 focus:outline-hidden focus:ring-2 focus:ring-primary-500 disabled:cursor-not-allowed disabled:opacity-60"
                  />
                )}
              />
              {bioError ? (
                <p id="bio-error" role="alert" className="text-sm text-error-600 dark:text-error-400">
                  {bioError}
                </p>
              ) : (
                <p id="bio-help" className="text-xs text-neutral-500 dark:text-neutral-400">
                  Plain text, at most {BIO_MAX} characters. Line breaks are kept.
                </p>
              )}
            </div>

            <div className="space-y-1">
              <Controller
                name="isListed"
                control={control}
                render={({ field }) => (
                  <label className="flex items-center gap-3 text-sm font-medium text-neutral-700 dark:text-neutral-300">
                    <input
                      type="checkbox"
                      role="switch"
                      checked={field.value}
                      onChange={(event) => field.onChange(event.target.checked)}
                      onBlur={field.onBlur}
                      disabled={!canEdit}
                      aria-checked={field.value}
                      aria-describedby={listedError ? "listed-error" : "listed-help"}
                      aria-invalid={!!listedError}
                      className="h-5 w-9 accent-primary-600"
                    />
                    Listed in the doctor search
                  </label>
                )}
              />
              {listedError ? (
                <p id="listed-error" role="alert" className="text-sm text-error-600 dark:text-error-400">
                  {listedError}
                </p>
              ) : (
                <p id="listed-help" className="text-xs text-neutral-500 dark:text-neutral-400">
                  {LISTING_EXPLANATION}
                </p>
              )}
            </div>
          </div>

          {canEdit && (
            <div className="unified-form-actions">
              <Button
                type="submit"
                variant={isSaving ? "outline" : "primary"}
                size="lg"
                disabled={isSaving}
                className="min-w-[120px]"
              >
                {isSaving ? (
                  <>
                    <Icons.LoadingSpinner className="w-4 h-4" />
                    Saving...
                  </>
                ) : (
                  <>
                    <Icons.Save className="w-4 h-4" />
                    Save Profile
                  </>
                )}
              </Button>
            </div>
          )}
        </form>
      </FormProvider>
    </div>
  );
};

export default PublicProfile;

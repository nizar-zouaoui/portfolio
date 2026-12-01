import { Controller, FormProvider } from "react-hook-form";

import { DOCTOR_PROFILE_LIMITS } from "@nizar-repo/practices-types";
import {
  Button,
  Field,
  Input,
  Loader,
  PageHeader,
  SwitchField,
  TextareaField,
} from "@nizar-repo/ui";
import Icons from "@nizar-repo/ui/src/components/Icons";
import useAccess from "contexts/AuthContext/useAccess";

import { SectionIcon } from "components/Layout/sectionIcons";
import PageMessage from "components/PageMessage";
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

const { DISPLAY_NAME_MAX, TITLE_MAX, TAGS_MAX_COUNT, TAG_MAX_LENGTH, BIO_MAX } =
  DOCTOR_PROFILE_LIMITS;

/**
 * The doctor's public profile: display name, title, specialities,
 * languages, bio and whether it is listed in the public doctor search.
 * Editable with WRITE on PRACTICES; the account needs a practice.
 */
const PublicProfile = () => {
  const { can, practiceId } = useAccess();
  const canEdit = can(WRITE_OWN_PRACTICE);
  const hasPractice = Boolean(practiceId);
  const {
    profile,
    isNew,
    isLoading,
    loadFailed,
    formMethods,
    onSubmit,
    isSaving,
  } = useDoctorProfile({ enabled: hasPractice });

  if (!hasPractice)
    return (
      <PageMessage
        title="No practice"
        text="Your account is not in a practice yet, so it cannot have a public profile. An administrator places accounts in a practice."
      />
    );
  if (loadFailed)
    return (
      <PageMessage title="Public profile" text="The profile could not be loaded." />
    );
  if (isLoading || (!profile && !isNew)) return <Loader />;

  const control = formMethods.control;
  const bioError = formMethods.formState.errors.bio?.message;
  const listedError = formMethods.formState.errors.isListed?.message;

  return (
    <div className="content-form">
      <SEOHelmet
        description="Your public profile"
        title="Public profile - Dashboard"
      />
      <PageHeader
        icon={<SectionIcon.publicProfile />}
        title="Public profile"
        description="What patients see about you in the doctor search."
      />
      <FormProvider {...formMethods}>
        <form onSubmit={onSubmit} className="unified-form-container" noValidate>
          <div className="unified-form-header">
            <div className="min-w-0 grow">
              <h2 className="section-title">
                {profile ? profile.displayName : "Create your public profile"}
              </h2>
              {profile ? (
                <p className="text-sm text-neutral-600 dark:text-neutral-300">
                  Public web address:{" "}
                  <a
                    href={publicProfileUrl(profile.slug)}
                    className="font-mono text-primary-600 dark:text-primary-400 underline break-all"
                  >
                    {publicProfileUrl(profile.slug)}
                  </a>
                  {!profile.isListed &&
                    " (visible only while the profile is listed)"}
                </p>
              ) : (
                <p className="text-sm text-neutral-600 dark:text-neutral-300">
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

            <Field
              id="bio-input"
              label="Bio"
              help={`Plain text, at most ${BIO_MAX} characters. Line breaks are kept.`}
              error={bioError}
            >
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
                  <TextareaField
                    id="bio-input"
                    {...field}
                    rows={6}
                    disabled={!canEdit}
                    invalid={!!bioError}
                    aria-describedby={
                      bioError ? "bio-input-error" : "bio-input-help"
                    }
                  />
                )}
              />
            </Field>

            <Controller
              name="isListed"
              control={control}
              render={({ field }) => (
                <SwitchField
                  id="listed"
                  label="Listed in the doctor search"
                  help={LISTING_EXPLANATION}
                  error={listedError}
                  checked={field.value}
                  onChange={(event) => field.onChange(event.target.checked)}
                  onBlur={field.onBlur}
                  disabled={!canEdit}
                />
              )}
            />
          </div>

          {canEdit && (
            <div className="unified-form-actions">
              <Button
                type="submit"
                variant={isSaving ? "outline" : "primary"}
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

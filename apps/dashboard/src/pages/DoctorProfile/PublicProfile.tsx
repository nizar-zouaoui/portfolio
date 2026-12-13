import { Controller, FormProvider } from "react-hook-form";

import { DOCTOR_PROFILE_LIMITS } from "@nizar-repo/practices-types";
import {
  Button,
  ButtonLink,
  Fields,
  Form,
  FormActions,
  FormBody,
  FormHeader,
  Input,
  PageHeader,
  SwitchField,
  TagInput,
  Textarea,
} from "@nizar-repo/ui";
import useAccess from "contexts/AuthContext/useAccess";

import SEOHelmet from "components/SEO";

import { WRITE_OWN_PRACTICE } from "helpers/clinicAccess";

import {
  LISTING_EXPLANATION,
  publicProfileUrl,
  SUGGESTED_LANGUAGES,
  SUGGESTED_SPECIALITIES,
} from "./profileOptions";
import useDoctorProfile from "./useDoctorProfile";
import {
  CancelLink,
  LoadFailedMessage,
  NoPracticeMessage,
  PageLoading,
} from "../Practices/setupParts";
import usePhoneSize from "../Practices/usePhoneSize";

const { DISPLAY_NAME_MAX, TITLE_MAX, TAGS_MAX_COUNT, TAG_MAX_LENGTH, BIO_MAX } =
  DOCTOR_PROFILE_LIMITS;

const TITLE_ID = "profile-form-title";

/**
 * The doctor's public profile: display name, title, specialities,
 * languages, bio and whether it is listed in the public doctor search
 * (flow f13-02). Editable with WRITE on PRACTICES; the account needs a
 * practice.
 */
const PublicProfile = () => {
  const { can, practiceId } = useAccess();
  const canEdit = can(WRITE_OWN_PRACTICE);
  const hasPractice = Boolean(practiceId);
  const { phone, size } = usePhoneSize();
  const {
    profile,
    isNew,
    isLoading,
    loadFailed,
    retry,
    formMethods,
    onSubmit,
    isSaving,
  } = useDoctorProfile({ enabled: hasPractice });

  const seo = (
    <SEOHelmet description="Your public profile" title="Public profile" />
  );
  if (!hasPractice)
    return (
      <>
        {seo}
        <NoPracticeMessage text="Your account is not in a practice yet, so it cannot have a public profile. An administrator places accounts in a practice." />
      </>
    );
  if (loadFailed)
    return (
      <>
        {seo}
        <LoadFailedMessage
          title="Public profile"
          text="The profile could not be loaded."
          onRetry={retry}
        />
      </>
    );
  if (isLoading || (!profile && !isNew))
    return (
      <>
        {seo}
        <PageLoading />
      </>
    );

  const control = formMethods.control;
  const listedError = formMethods.formState.errors.isListed?.message;
  const address = profile ? publicProfileUrl(profile.slug) : undefined;

  return (
    <>
      {seo}
      <PageHeader
        icon="user-circle"
        title="Public profile"
        count="What patients see about you in the doctor search."
        actions={
          address &&
          profile?.isListed && (
            <ButtonLink
              href={address}
              variant="secondary"
              icon="eye"
              size={size}
              full={phone}
            >
              See my public page
            </ButtonLink>
          )
        }
      />
      <div className="w-full max-w-content-form">
        <FormProvider {...formMethods}>
          <Form titleId={TITLE_ID} onSubmit={onSubmit}>
            <FormHeader
              titleId={TITLE_ID}
              title={
                <span className="wrap-anywhere">
                  {profile ? profile.displayName : "Create your public profile"}
                </span>
              }
              description={
                address ? (
                  <span className="wrap-anywhere">
                    Public web address: {address}
                    {!profile?.isListed &&
                      " (visible only while the profile is listed)"}
                  </span>
                ) : (
                  "Your profile gets its public web address when you save it."
                )
              }
            />
            <FormBody>
              <Fields>
                <Input
                  control={control}
                  name="displayName"
                  label="Display name"
                  autoComplete="name"
                  size={size}
                  disabled={!canEdit}
                  rules={{
                    required: "Display name is required",
                    validate: (value) =>
                      String(value).trim().length > 0 ||
                      "Display name is required",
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
                  size={size}
                  disabled={!canEdit}
                  help="Shown before your name, for example Dr."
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
                  suggestions={SUGGESTED_SPECIALITIES}
                  maxCount={TAGS_MAX_COUNT}
                  maxLength={TAG_MAX_LENGTH}
                  disabled={!canEdit}
                  help={`Pick from the suggestions or type your own; at most ${TAGS_MAX_COUNT}.`}
                />
                <TagInput
                  control={control}
                  name="languages"
                  label="Languages"
                  suggestions={SUGGESTED_LANGUAGES}
                  maxCount={TAGS_MAX_COUNT}
                  maxLength={TAG_MAX_LENGTH}
                  disabled={!canEdit}
                  help="The languages you speak with patients."
                />
                <Textarea
                  control={control}
                  name="bio"
                  id="bio-input"
                  label="Bio"
                  rows={5}
                  showCount
                  maxLength={BIO_MAX}
                  disabled={!canEdit}
                  help={`Plain text, at most ${BIO_MAX} characters. Line breaks are kept.`}
                  rules={{
                    maxLength: {
                      value: BIO_MAX,
                      message: `Bio must not exceed ${BIO_MAX} characters`,
                    },
                  }}
                />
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
                      onCheckedChange={field.onChange}
                      onBlur={field.onBlur}
                      disabled={!canEdit}
                    />
                  )}
                />
              </Fields>
            </FormBody>
            {canEdit && (
              <FormActions>
                <CancelLink />
                <Button
                  type="submit"
                  loading={isSaving}
                  loadingLabel="Saving..."
                >
                  Save profile
                </Button>
              </FormActions>
            )}
          </Form>
        </FormProvider>
      </div>
    </>
  );
};

export default PublicProfile;

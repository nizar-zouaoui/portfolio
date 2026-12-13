import { FormProvider } from "react-hook-form";

import {
  Button,
  Fields,
  Form,
  FormActions,
  FormBody,
  FormHeader,
  FormRow,
  Input,
  PageHeader,
} from "@nizar-repo/ui";
import useAccess from "contexts/AuthContext/useAccess";

import SEOHelmet from "components/SEO";

import { WRITE_OWN_PRACTICE } from "helpers/clinicAccess";

import useMyPractice from "./useMyPractice";
import { PracticeStatusBadge } from "../PracticeStatusBadge";
import {
  CancelLink,
  LoadFailedMessage,
  NoPracticeMessage,
  PageLoading,
} from "../setupParts";
import usePhoneSize from "../usePhoneSize";

const TITLE_ID = "practice-form-title";

const lengthRule = (label: string) => ({
  maxLength: {
    value: 200,
    message: `${label} must not exceed 200 characters`,
  },
});

/** The member's own practice: name, address and phone, editable with WRITE (flow f13-01). */
const MyPractice = () => {
  const { can } = useAccess();
  const canEdit = can(WRITE_OWN_PRACTICE);
  const { size } = usePhoneSize();
  const {
    practice,
    isLoading,
    hasNoPractice,
    loadFailed,
    retry,
    formMethods,
    onSubmit,
    isSaving,
  } = useMyPractice();

  const seo = <SEOHelmet description="Your practice" title="Practice" />;
  if (hasNoPractice)
    return (
      <>
        {seo}
        <NoPracticeMessage text="Your account is not in a practice yet. An administrator places accounts in a practice." />
      </>
    );
  if (loadFailed)
    return (
      <>
        {seo}
        <LoadFailedMessage
          title="Practice"
          text="The practice could not be loaded."
          onRetry={retry}
        />
      </>
    );
  if (isLoading || !practice)
    return (
      <>
        {seo}
        <PageLoading />
      </>
    );

  const { control } = formMethods;
  const field = {
    control,
    size,
    disabled: !canEdit,
  } as const;

  return (
    <>
      {seo}
      <PageHeader
        icon="office-building"
        title="Practice"
        count="Your practice's name, address and phone number."
      />
      <div className="w-full max-w-content-form">
        <FormProvider {...formMethods}>
          <Form titleId={TITLE_ID} onSubmit={onSubmit}>
            <FormHeader
              title={<span className="wrap-anywhere">{practice.name}</span>}
              titleId={TITLE_ID}
              badge={<PracticeStatusBadge status={practice.status} />}
              description={`Web name: ${practice.slug}`}
            />
            <FormBody>
              <Fields>
                <Input
                  {...field}
                  name="name"
                  label="Practice name"
                  autoComplete="organization"
                  rules={{
                    required: "Practice name is required",
                    validate: (value) =>
                      String(value).trim().length > 0 ||
                      "Practice name is required",
                    maxLength: {
                      value: 100,
                      message: "Name must not exceed 100 characters",
                    },
                  }}
                />
                <Input
                  {...field}
                  name="address.street"
                  label="Street"
                  autoComplete="street-address"
                  rules={lengthRule("Street")}
                />
                <FormRow>
                  <Input
                    {...field}
                    name="address.postalCode"
                    label="Postal code"
                    autoComplete="postal-code"
                    rules={lengthRule("Postal code")}
                  />
                  <Input
                    {...field}
                    name="address.city"
                    label="City"
                    autoComplete="address-level2"
                    rules={lengthRule("City")}
                  />
                </FormRow>
                <Input
                  {...field}
                  name="address.country"
                  label="Country"
                  autoComplete="country-name"
                  rules={lengthRule("Country")}
                />
                <Input
                  {...field}
                  name="phoneNumber"
                  label="Phone number"
                  type="tel"
                  autoComplete="tel"
                  rules={{
                    pattern: {
                      value: /^[0-9+().\-\s]{3,30}$|^\s*$/,
                      message: "Digits, spaces and + ( ) - . only",
                    },
                  }}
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
                  Save practice
                </Button>
              </FormActions>
            )}
          </Form>
        </FormProvider>
      </div>
    </>
  );
};

export default MyPractice;

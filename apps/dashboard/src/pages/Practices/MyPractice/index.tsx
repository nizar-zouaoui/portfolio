import { FormProvider } from "react-hook-form";
import { FaClinicMedical } from "react-icons/fa";

import { Button, Input, Loader } from "@nizar-repo/ui";
import Icons from "@nizar-repo/ui/src/components/Icons";
import useAccess from "contexts/AuthContext/useAccess";
import usePageHeaderInit from "contexts/PageHeaderContext/usePageHeaderInit";

import SEOHelmet from "components/SEO";

import { WRITE_OWN_PRACTICE } from "helpers/clinicAccess";

import useMyPractice from "./useMyPractice";
import { PracticeStatusBadge } from "../PracticeStatusBadge";

const ADDRESS_FIELDS = [
  { name: "address.street", label: "Street", autoComplete: "street-address" },
  { name: "address.postalCode", label: "Postal Code", autoComplete: "postal-code" },
  { name: "address.city", label: "City", autoComplete: "address-level2" },
  { name: "address.country", label: "Country", autoComplete: "country-name" },
] as const;

const Notice = ({ title, text }: { title: string; text: string }) => (
  <div className="max-w-xl mx-auto px-6 py-16 text-center">
    <h1 className="text-2xl font-bold text-gray-900 dark:text-white mb-2">
      {title}
    </h1>
    <p className="text-gray-600 dark:text-gray-400">{text}</p>
  </div>
);

/** The member's own practice: name, address and phone, editable with WRITE. */
const MyPractice = () => {
  usePageHeaderInit({
    title: "Practice",
    description: "Your practice's name, address and phone number.",
    icon: <FaClinicMedical />,
  });
  const { can } = useAccess();
  const canEdit = can(WRITE_OWN_PRACTICE);
  const {
    practice,
    isLoading,
    hasNoPractice,
    loadFailed,
    formMethods,
    onSubmit,
    isSaving,
  } = useMyPractice();

  if (hasNoPractice)
    return (
      <Notice
        title="No practice"
        text="Your account is not in a practice yet. An administrator places accounts in a practice."
      />
    );
  if (loadFailed)
    return <Notice title="Practice" text="The practice could not be loaded." />;
  if (isLoading || !practice) return <Loader />;

  return (
    <div className="max-w-2xl mx-auto px-6 py-8">
      <SEOHelmet description="Your practice" title="Practice - Dashboard" />
      <FormProvider {...formMethods}>
        <form onSubmit={onSubmit} className="unified-form-container">
          <div className="unified-form-header">
            <FaClinicMedical className="w-8 h-8 text-primary-600" />
            <div className="grow">
              <h2 className="text-2xl font-bold text-gray-900 dark:text-white">
                {practice.name}
              </h2>
              <p className="text-gray-600 dark:text-gray-400">
                Web name: <span className="font-mono">{practice.slug}</span>
              </p>
            </div>
            <PracticeStatusBadge status={practice.status} />
          </div>

          <div className="space-y-6">
            <Input
              control={formMethods.control}
              name="name"
              label="Practice Name"
              autoComplete="organization"
              disabled={!canEdit}
              rules={{
                validate: (value) =>
                  String(value).trim().length > 0 || "Practice name is required",
                maxLength: {
                  value: 100,
                  message: "Name must not exceed 100 characters",
                },
              }}
            />
            {ADDRESS_FIELDS.map(({ name, label, autoComplete }) => (
              <Input
                key={name}
                control={formMethods.control}
                name={name}
                label={label}
                autoComplete={autoComplete}
                disabled={!canEdit}
                rules={{
                  maxLength: {
                    value: 200,
                    message: `${label} must not exceed 200 characters`,
                  },
                }}
              />
            ))}
            <Input
              control={formMethods.control}
              name="phoneNumber"
              label="Phone Number"
              type="tel"
              autoComplete="tel"
              disabled={!canEdit}
              rules={{
                pattern: {
                  value: /^[0-9+().\-\s]{3,30}$|^\s*$/,
                  message: "Digits, spaces and + ( ) - . only",
                },
              }}
            />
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
                    Save Practice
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

export default MyPractice;

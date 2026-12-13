import { PageHeader } from "@nizar-repo/ui";

import SEOHelmet from "components/SEO";

import useEditAct from "./useEditAct";
import ActForm from "../Forms/ActForm";

const EditAct = () => {
  const { defaultValues, onSubmit, isLoading, error } = useEditAct();
  return (
    <>
      <SEOHelmet title="Edit act" description="Change the act's name, price, duration or description." />
      <PageHeader icon="clipboard-list" title="Edit act" />
      <ActForm
        defaultValues={defaultValues}
        loading={isLoading}
        onSubmit={onSubmit}
        error={error}
      />
    </>
  );
};

export default EditAct;

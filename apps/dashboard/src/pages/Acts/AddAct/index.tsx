import { PageHeader } from "@nizar-repo/ui";

import SEOHelmet from "components/SEO";

import useAddAct from "./useAddAct";
import ActForm from "../Forms/ActForm";

const AddAct = () => {
  const { onSubmit, isLoading, error } = useAddAct();
  return (
    <>
      <SEOHelmet title="Add act" description="A new medical act for the practice's catalogue." />
      <PageHeader icon="clipboard-list" title="Add act" />
      <ActForm loading={isLoading} onSubmit={onSubmit} error={error} />
    </>
  );
};

export default AddAct;

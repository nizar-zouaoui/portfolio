import { PageHeader } from "@nizar-repo/ui";

import { SectionIcon } from "components/Layout/sectionIcons";

import useAddAct from "./useAddAct";
import ActForm from "../Forms/ActForm";

const AddAct = () => {
  const { onSubmit, isLoading, error } = useAddAct();
  return (
    <div className="content-form">
      <PageHeader
        icon={<SectionIcon.acts />}
        title="Add act"
        description="A new medical act for the practice's catalogue."
      />
      <ActForm loading={isLoading} onSubmit={onSubmit} error={error} />
    </div>
  );
};

export default AddAct;

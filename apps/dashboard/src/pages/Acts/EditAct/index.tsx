import { PageHeader } from "@nizar-repo/ui";

import { SectionIcon } from "components/Layout/sectionIcons";

import useEditAct from "./useEditAct";
import ActForm from "../Forms/ActForm";

const EditAct = () => {
  const { defaultValues, onSubmit, isLoading, error } = useEditAct();
  return (
    <div className="content-form">
      <PageHeader
        icon={<SectionIcon.acts />}
        title="Edit act"
        description="Change the act's name, price, duration or description."
      />
      <ActForm
        defaultValues={defaultValues}
        loading={isLoading}
        onSubmit={onSubmit}
        error={error}
      />
    </div>
  );
};

export default EditAct;

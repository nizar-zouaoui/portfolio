import { FaEdit } from "react-icons/fa";

import usePageHeaderInit from "contexts/PageHeaderContext/usePageHeaderInit";

import useEditAct from "./useEditAct";
import ActForm from "../Forms/ActForm";

const EditAct = () => {
  const { defaultValues, onSubmit, isLoading, error } = useEditAct();
  usePageHeaderInit({
    title: "Edit Act",
    description: "Edit Act page is destined to edit a act.",
    icon: <FaEdit />,
  });
  return (
    <div className="w-2/3 lg:w-1/2 mx-auto mt-8">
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

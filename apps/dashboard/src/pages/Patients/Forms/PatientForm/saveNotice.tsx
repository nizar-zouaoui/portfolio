import React, { useCallback, useState } from "react";

import useToastContext from "@nizar-repo/toast/Context/useToastContext";
import { Notice } from "@nizar-repo/ui";

import generateApiMessage, {
  apiErrorFields,
  isDuplicateKeysError,
} from "helpers/generateApiMessage";

export const DUPLICATE_PATIENT_TITLE = "This patient is already in your list";
export const DUPLICATE_PATIENT_TEXT =
  "An active patient has the same full name, birth date and phone number. Look for them in the patient list, or change one of the three if this is someone else.";

/**
 * The form-level notice of a refused save, where the user is looking
 * (proposal P27): a duplicate patient in plain words (board f08-04b), or the
 * server's field checks ("Invalid Full Name", "Invalid Phone Number").
 * Null for any other refusal.
 */
export const patientSaveNotice = (error: unknown): React.ReactNode => {
  if (isDuplicateKeysError(error))
    return (
      <Notice tone="error" role="alert" title={DUPLICATE_PATIENT_TITLE}>
        {DUPLICATE_PATIENT_TEXT}
      </Notice>
    );
  const fields = apiErrorFields(error);
  if (fields.length)
    return (
      <Notice tone="error" role="alert">
        {fields.length === 1 ? (
          fields[0].msg
        ) : (
          <>
            {fields.map((field, index) => (
              <span key={index} className="block">
                {field.msg}
              </span>
            ))}
          </>
        )}
      </Notice>
    );
  return null;
};

/**
 * The answer to a refused save of the patient form: the notice above the
 * fields when the form can say it, otherwise the server's text in a toast.
 */
const usePatientSaveNotice = () => {
  const { toast } = useToastContext();
  const [notice, setNotice] = useState<React.ReactNode>(null);
  const onError = useCallback(
    (error: unknown) => {
      const formNotice = patientSaveNotice(error);
      setNotice(formNotice);
      if (!formNotice) toast({ type: "error", message: generateApiMessage(error) });
    },
    [toast],
  );
  const clear = useCallback(() => setNotice(null), []);
  return { notice, onError, clear };
};

export default usePatientSaveNotice;

import { useLoaderData, useNavigate } from "react-router";

import { PatientJson } from "@nizar-repo/patients-types";
import useToastContext from "@nizar-repo/toast/Context/useToastContext";
import { useMutation, useQueryClient } from "@tanstack/react-query";
import Api from "sdks";

import usePatientSaveNotice from "../Forms/PatientForm/saveNotice";
import { EditPatientType } from "../Forms/PatientForm/usePatientForm";

const useEditPatient = () => {
  const { patient } = useLoaderData() as {
    patient: PatientJson;
  };

  const queryClient = useQueryClient();
  const navigate = useNavigate();
  const { toast } = useToastContext();
  const saveNotice = usePatientSaveNotice();
  const { mutate: editPatient, isPending: isLoading } = useMutation({
    mutationFn: async (data: EditPatientType) => {
      // birthDate is a "YYYY-MM-DD" string in the form; the API wants a date.
      const body = data.birthDate
        ? { ...data, birthDate: new Date(data.birthDate) }
        : { ...data, birthDate: undefined };
      await Api.patientsSDK.updatePatientData({
        params: { id: patient._id },
        body,
      });
    },
    onMutate: () => saveNotice.clear(),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["patients"] });
      navigate(-1);
      toast({
        type: "success",
        message: "Successfully updated the patient",
        timer: 2000,
      });
    },
    // A duplicate or the server's field checks in the form's notice; anything else in a toast.
    onError: saveNotice.onError,
  });

  return {
    defaultValues: {
      email: patient.email,
      fullName: patient.fullName,
      phoneNumber: patient.phoneNumber,
      birthDate: new Date(patient.birthDate).toISOString().split("T")[0],
      medicalHistoryId: patient.medicalHistoryId,
    },
    onSubmit: (data: EditPatientType) => editPatient(data),
    isLoading,
    notice: saveNotice.notice,
    /** The form's title. */
    name: patient.fullName,
  };
};

export default useEditPatient;

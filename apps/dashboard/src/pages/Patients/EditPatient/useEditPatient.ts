import { useLoaderData, useNavigate } from "react-router";

import { LeanPatientDocument } from "@nizar-repo/patients-types";
import useToastContext from "@nizar-repo/toast/Context/useToastContext";
import { useMutation, useQueryClient } from "@tanstack/react-query";
import Api from "sdks";

import generateApiMessage from "helpers/generateApiMessage";

import { EditPatientType } from "../Forms/PatientForm/usePatientForm";

const useEditPatient = () => {
  const { patient } = useLoaderData() as {
    patient: LeanPatientDocument;
  };

  const queryClient = useQueryClient();
  const navigate = useNavigate();
  const { toast } = useToastContext();
  const { mutate: addPatient, isPending: isLoading } = useMutation({
    mutationFn: async (data: EditPatientType) => {
      // birthDate is a "YYYY-MM-DD" string in the form; the API wants a date.
      const body = data.birthDate
        ? { ...data, birthDate: new Date(data.birthDate) }
        : { ...data, birthDate: undefined };
      await Api.patientsSDK.updatePatientData({
        params: { id: patient._id.toString() },
        body,
      });
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["patients"] });
      navigate(-1);
      toast({
        type: "success",
        message: "Successfully updated the patient",
        timer: 2000,
      });
    },
    onError: (error) => {
      toast({
        type: "error",
        message: generateApiMessage(error),
        timer: 2000,
      });
    },
  });

  return {
    defaultValues: {
      email: patient.email,
      fullName: patient.fullName,
      phoneNumber: patient.phoneNumber,
      birthDate: new Date(patient.birthDate).toISOString().split("T")[0],
      medicalHistoryId: patient.medicalHistoryId,
    },
    onSubmit: (data: EditPatientType) => addPatient(data),
    isLoading,
  };
};

export default useEditPatient;

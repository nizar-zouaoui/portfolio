import { createContext, useContext, useEffect } from "react";

/** Sets the record's name in the breadcrumb (the Layout provides it). */
export const PageCrumbContext = createContext<(label: string | undefined) => void>(() => {});

/**
 * A deeper page names its record in the top bar's breadcrumb: the patient's
 * appointments page calls `usePageCrumb(patient?.name)`, and the breadcrumb
 * reads "Clinic > Patients > Leila Trabelsi" (and "... > Leila Trabelsi >
 * New appointment" on the appointment forms, with the name as a link). Until
 * the name is known (undefined) the breadcrumb says "Appointments". The name
 * is dropped when the page goes away. Outside the Layout it does nothing.
 */
export const usePageCrumb = (label: string | undefined) => {
  const setCrumb = useContext(PageCrumbContext);
  useEffect(() => {
    setCrumb(label);
    return () => setCrumb(undefined);
  }, [label, setCrumb]);
};

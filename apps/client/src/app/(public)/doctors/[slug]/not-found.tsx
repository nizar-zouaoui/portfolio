import { DoctorNotFoundMessage } from "./DoctorMessages";

/**
 * The 404 page of /doctors/[slug] (board f03-03f), inside the patient
 * site's frame. A server component that renders the client message.
 */
export default function DoctorNotFound(): React.JSX.Element {
  return <DoctorNotFoundMessage />;
}

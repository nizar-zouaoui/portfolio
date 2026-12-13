import type { Gallery } from "./types";
import ButtonLink from "../components/Button/ButtonLink";
import PageHeader from "../components/PageHeader";

const patients = (
  <PageHeader icon="users" title="Patients" count="11 patients" actions={<ButtonLink href="#" icon="plus">Add patient</ButtonLink>} />
);

export const gallery: Gallery = {
  root: "dn-page-header",
  items: [
    patients,
    <PageHeader
      icon="calendar"
      title="Appointments"
      count="Leila Trabelsi"
      actions={
        <>
          <ButtonLink href="#" variant="secondary">Patients</ButtonLink>
          <ButtonLink href="#" icon="plus">New appointment</ButtonLink>
        </>
      }
    />,
    <PageHeader icon="clipboard-list" title="Online bookings" count="3 bookings" />,
    // Phone
    <PageHeader
      phone
      icon="users"
      title="Patients"
      count="11 patients"
      actions={<ButtonLink href="#" icon="plus" size="lg" full>Add patient</ButtonLink>}
    />,
    <PageHeader
      phone
      icon="calendar"
      title="Appointments"
      count="Leila Trabelsi"
      actions={
        <>
          <ButtonLink href="#" icon="plus" size="lg" full>New appointment</ButtonLink>
          <ButtonLink href="#" variant="secondary" size="lg" full>Patients</ButtonLink>
        </>
      }
    />,
    // Dark theme
    patients,
  ],
};

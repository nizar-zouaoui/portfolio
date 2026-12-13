import type { Gallery } from "./types";
import Button from "../components/Button";
import ButtonLink from "../components/Button/ButtonLink";
import EmptyState from "../components/EmptyState";
import Icon from "../components/Icon";

const findADentist = (
  <EmptyState icon="calendar" action={<ButtonLink href="#" icon="search">Find a dentist</ButtonLink>}>
    You have no appointments yet.
  </EmptyState>
);

const noPatients = (
  <EmptyState
    compact
    icon="users"
    action={
      <ButtonLink href="#" size="sm" icon={<Icon name="plus" size="sm" />}>
        Add patient
      </ButtonLink>
    }
  >
    No patients yet.
  </EmptyState>
);

export const gallery: Gallery = {
  root: "dn-empty",
  items: [
    findADentist,
    <EmptyState icon="calendar">No online bookings yet.</EmptyState>,
    noPatients,
    <EmptyState compact icon="search">
      Nothing matches &quot;Hamza&quot;.
    </EmptyState>,
    <EmptyState
      compact
      icon="search"
      action={
        <Button type="button" variant="quiet" size="sm">
          Clear the search
        </Button>
      }
    >
      Nothing matches &quot;Hamza&quot;.
    </EmptyState>,
    // Dark theme
    findADentist,
    noPatients,
  ],
};

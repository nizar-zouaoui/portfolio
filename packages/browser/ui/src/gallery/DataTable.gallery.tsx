import type { Gallery } from "./types";
import { AvatarRow } from "../components/Avatar";
import Badge, { AppointmentStatusBadge } from "../components/Badge";
import Button from "../components/Button";
import ButtonLink from "../components/Button/ButtonLink";
import {
  type SortState,
  Table,
  TableActions,
  TableCard,
  TableCell,
  TableCount,
  TableFooterBar,
  TableHead,
  TableHeadCell,
  TableLine,
  TableLoading,
  TableName,
  TablePrimary,
  TableRow,
  TableScroll,
  TableSecondary,
  TableStack,
  TableText,
  TableToolbar,
} from "../components/DataTable/parts";
import EmptyState from "../components/EmptyState";
import SearchInput from "../components/forms/SearchInput";
import { Switch } from "../components/forms/Switch";

const noop = () => {};

/* ------------------------------------------------------------- patients */

type Patient = { name: string; phone: string; email?: string; born: string; age: number; archived?: boolean };

const INES: Patient = { name: "Ines Gharbi", phone: "25 678 901", email: "ines.gharbi@example.test", born: "9 Jan 1991", age: 35 };
const KARIM: Patient = { name: "Karim Mansour", phone: "22 345 678", born: "2 Nov 1975", age: 51 };
const LEILA: Patient = { name: "Leila Trabelsi", phone: "21 234 567", email: "leila.trabelsi@example.test", born: "14 Mar 1988", age: 38 };
const MOHAMED: Patient = {
  name: "Mohamed Amine Ben Abdelkader El Ouaer",
  phone: "29 012 345",
  email: "mohamed.amine.ben.abdelkader.el.ouaer@clinique-dentaire-du-lac.example.test",
  born: "8 Aug 1979",
  age: 47,
};
const HATEM: Patient = { name: "Hatem Cherif", phone: "25 902 114", email: "hatem.cherif@example.test", born: "12 Apr 1972", age: 54, archived: true };
const RANIA: Patient = { name: "Rania Bouazizi", phone: "22 770 031", born: "5 Sep 1986", age: 40, archived: true };

const toolbar = (archived: boolean, search = "") => (
  <TableToolbar>
    <SearchInput variant="toolbar" label="Search patients" value={search} onValueChange={noop} />
    <Switch size="sm" label="Show archived" checked={archived} />
  </TableToolbar>
);

const patientsHead = (contact: SortState = "none") => (
  <TableHead>
    <TableHeadCell width="name" sort="ascending">Patient name</TableHeadCell>
    <TableHeadCell width="contact" sort={contact}>Contact information</TableHeadCell>
    <TableHeadCell width="date" sort="none">Birth date</TableHeadCell>
    <TableHeadCell actions="wide" />
  </TableHead>
);

const patientRow = (patient: Patient, hovered = false) => (
  <TableRow key={patient.name} archived={patient.archived} className={hovered ? "is-hover" : undefined}>
    <TableCell rowHeader>
      <AvatarRow as="span" name={patient.name}>
        <TableName href="#">{patient.name}</TableName>
        {patient.archived && <Badge tone="neutral">Archived</Badge>}
      </AvatarRow>
    </TableCell>
    <TableCell>
      <TableStack>
        <TableLine icon="phone">{patient.phone}</TableLine>
        <TableLine icon="mail" sub>
          <span>{patient.email ?? "No email"}</span>
        </TableLine>
      </TableStack>
    </TableCell>
    <TableCell>
      <TablePrimary>{patient.born}</TablePrimary>
      <TableSecondary>{`Age: ${patient.age} years`}</TableSecondary>
    </TableCell>
    <TableCell actions>
      <TableActions>
        <Button type="button" variant="quiet" size="sm">Appointments</Button>
        {patient.archived ? (
          <Button type="button" variant="quiet" size="sm">Restore</Button>
        ) : (
          <>
            <Button type="button" variant="quiet" size="sm">Edit</Button>
            <Button type="button" variant="destructive-quiet" size="sm">Archive</Button>
          </>
        )}
      </TableActions>
    </TableCell>
  </TableRow>
);

const patientsTable = (
  rows: Patient[],
  options: { hovered?: string; archived?: boolean; caption: string; label: string; count: string },
) => (
  <TableCard>
    {toolbar(Boolean(options.archived))}
    <TableScroll label={options.label}>
      <Table caption={options.caption}>
        {patientsHead()}
        <tbody>{rows.map((patient) => patientRow(patient, patient.name === options.hovered))}</tbody>
      </Table>
    </TableScroll>
    <TableFooterBar>
      <TableCount>{options.count}</TableCount>
    </TableFooterBar>
  </TableCard>
);

const headOnly = (label: string, search = "") => (
  <>
    {toolbar(false, search)}
    <TableScroll label={label}>
      <Table caption="Patients">{patientsHead()}</Table>
    </TableScroll>
  </>
);

/* ------------------------------------------------------- online bookings */

type Booking = {
  day: string;
  time: string;
  name: string;
  born: string;
  phone: string;
  record: string;
  note?: string;
  status: "BOOKED" | "COMPLETED" | "CANCELLED";
};

const BOOKINGS: Booking[] = [
  { day: "Tue 15 Dec 2026", time: "09:00", name: "Nadia Ferchichi", born: "Born 4 Feb 1992", phone: "26 118 740", record: "Not in a patient record yet", note: "First visit, I have a sensitive tooth.", status: "BOOKED" },
  { day: "Tue 15 Dec 2026", time: "10:00", name: "Omar Zouari", born: "Born 19 Sep 1985", phone: "27 604 213", record: "In a patient record", note: "Please call me before.", status: "BOOKED" },
  { day: "Tue 15 Dec 2026", time: "10:30", name: "Salma Dridi", born: "Born 23 Jun 2001", phone: "22 998 306", record: "The account is not linked to it.", status: "BOOKED" },
  { day: "Mon 7 Dec 2026", time: "15:00", name: "Leila Trabelsi", born: "Born 14 Mar 1988", phone: "21 234 567", record: "In a patient record", note: "Control visit after the fillings.", status: "COMPLETED" },
  { day: "Fri 4 Dec 2026", time: "09:30", name: "Rania Bouazizi", born: "Born 5 Sep 1986", phone: "22 770 031", record: "In a patient record", status: "CANCELLED" },
];

const bookingRow = (booking: Booking, hovered: boolean) => (
  <TableRow key={booking.time + booking.name} className={hovered ? "is-hover" : undefined}>
    <TableCell rowHeader nowrap>
      <TablePrimary bold>{booking.day}</TablePrimary>
      <TableSecondary>{booking.time}</TableSecondary>
    </TableCell>
    <TableCell>
      <TablePrimary>Check-up and cleaning</TablePrimary>
      <TableSecondary>30 minutes</TableSecondary>
    </TableCell>
    <TableCell>
      <TableStack>
        <TablePrimary bold>{booking.name}</TablePrimary>
        <TableSecondary>{booking.born}</TableSecondary>
        <TableLine icon="phone" sub>{booking.phone}</TableLine>
        <TableSecondary>{booking.record}</TableSecondary>
      </TableStack>
    </TableCell>
    <TableCell>
      <TableText>{booking.note ?? <TableSecondary>No note</TableSecondary>}</TableText>
    </TableCell>
    <TableCell nowrap>
      <AppointmentStatusBadge status={booking.status} cancelledBy={booking.status === "CANCELLED" ? "PATIENT" : undefined} />
    </TableCell>
    <TableCell actions nowrap>
      <TableActions>
        {booking.status === "BOOKED" && (
          <>
            <Button type="button" variant="quiet" size="sm">Link to a patient</Button>
            <Button type="button" variant="destructive-quiet" size="sm">Cancel</Button>
          </>
        )}
      </TableActions>
    </TableCell>
  </TableRow>
);

const bookingsTable = (rows: Booking[], count: string) => (
  <TableCard>
    <TableScroll label="Online bookings table, scrolls sideways">
      <Table caption="Online bookings">
        <TableHead>
          <TableHeadCell>Time</TableHeadCell>
          <TableHeadCell>Reason</TableHeadCell>
          <TableHeadCell>Patient</TableHeadCell>
          <TableHeadCell>Note</TableHeadCell>
          <TableHeadCell>Status</TableHeadCell>
          <TableHeadCell actions />
        </TableHead>
        <tbody>{rows.map((booking, index) => bookingRow(booking, index === 1))}</tbody>
      </Table>
    </TableScroll>
    <TableFooterBar>
      <TableCount>{count}</TableCount>
    </TableFooterBar>
  </TableCard>
);

export const gallery: Gallery = {
  root: "dn-table-card",
  items: [
    patientsTable([INES, KARIM, LEILA, MOHAMED], {
      hovered: "Leila Trabelsi",
      caption: "Patients",
      label: "Patients table, scrolls sideways",
      count: "Showing 4 of 11 patients",
    }),
    // Sort states
    <TableCard>
      <TableScroll label="Sort states">
        <Table caption="The three sort states">{patientsHead("descending")}</Table>
      </TableScroll>
    </TableCard>,
    // Archived rows
    patientsTable([HATEM, RANIA], {
      archived: true,
      caption: "Archived patients",
      label: "Archived patients table, scrolls sideways",
      count: "Showing 2 of 2 archived patients",
    }),
    // Loading
    <TableCard>
      {headOnly("Loading patients")}
      <TableLoading />
    </TableCard>,
    // Empty
    <TableCard>
      {headOnly("No patients")}
      <EmptyState
        compact
        icon="users"
        action={
          <ButtonLink href="#" size="sm" icon="plus">
            Add patient
          </ButtonLink>
        }
      >
        No patients yet.
      </EmptyState>
    </TableCard>,
    // No search result
    <TableCard>
      {headOnly("No match", "Hamza")}
      <EmptyState compact icon="search">
        Nothing matches &quot;Hamza&quot;.
      </EmptyState>
    </TableCard>,
    // Online bookings
    bookingsTable(BOOKINGS, "Showing 5 of 5 bookings"),
    // Dark theme
    patientsTable([LEILA, MOHAMED, HATEM], {
      hovered: "Leila Trabelsi",
      archived: true,
      caption: "Patients, dark",
      label: "Patients table, dark",
      count: "Showing 3 of 11 patients",
    }),
    bookingsTable(BOOKINGS.slice(0, 2), "Showing 2 of 2 bookings"),
  ],
};

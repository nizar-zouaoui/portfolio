import type { Gallery } from "./types";
import Badge, {
  AppointmentStatusBadge,
  PaymentStatusBadge,
  PracticeStatusBadge,
} from "../components/Badge";

export const gallery: Gallery = {
  root: ["dn-badge", "dn-badge-group"],
  items: [
    // Appointment
    <AppointmentStatusBadge status="BOOKED" />,
    <AppointmentStatusBadge status="COMPLETED" />,
    <AppointmentStatusBadge status="NO_SHOW" />,
    <AppointmentStatusBadge status="CANCELLED" cancelledBy="PATIENT" />,
    <AppointmentStatusBadge status="CANCELLED" cancelledBy="PRACTICE" />,
    // Payment
    <PaymentStatusBadge status="PAID" />,
    <PaymentStatusBadge status="PENDING" />,
    <PaymentStatusBadge status="FREE" />,
    <PaymentStatusBadge status="PENDING" label="To pay at the practice" />,
    // Application
    <Badge tone="warning">Pending</Badge>,
    <Badge tone="success">Approved</Badge>,
    <Badge tone="error">Rejected</Badge>,
    // Practice
    <PracticeStatusBadge status="ACTIVE" />,
    <PracticeStatusBadge status="SUSPENDED" />,
    // Act
    <Badge tone="neutral" icon="archive">Archived</Badge>,
    // Tones
    <Badge tone="info">Booked</Badge>,
    <Badge tone="success">Completed</Badge>,
    <Badge tone="warning">No-show</Badge>,
    <Badge tone="error">Rejected</Badge>,
    <Badge tone="neutral">Free</Badge>,
    <Badge tone="cancelled">Cancelled</Badge>,
    // In use
    <PaymentStatusBadge status="PENDING" label="To pay at the practice" />,
    // Dark theme
    <AppointmentStatusBadge status="BOOKED" />,
    <AppointmentStatusBadge status="COMPLETED" />,
    <AppointmentStatusBadge status="NO_SHOW" />,
    <AppointmentStatusBadge status="CANCELLED" cancelledBy="PATIENT" />,
    <PaymentStatusBadge status="PAID" />,
    <PaymentStatusBadge status="PENDING" />,
    <PaymentStatusBadge status="FREE" />,
    <Badge tone="error">Rejected</Badge>,
    <PracticeStatusBadge status="SUSPENDED" />,
    <Badge tone="neutral" icon="archive">Archived</Badge>,
  ],
};

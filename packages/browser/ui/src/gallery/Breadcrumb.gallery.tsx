import type { Gallery } from "./types";
import Breadcrumb, { type BreadcrumbItem } from "../components/Breadcrumb";

/** The previews link nowhere: their links point at "#". */
const LINK = "#";

const clinic: BreadcrumbItem = { label: "Clinic" };
const patients = (className?: string): BreadcrumbItem => ({ label: "Patients", href: LINK, className });

export const gallery: Gallery = {
  root: "dn-breadcrumb",
  items: [
    <Breadcrumb items={[clinic, { label: "Patients" }]} />,
    <Breadcrumb items={[clinic, patients(), { label: "Leila Trabelsi" }]} />,
    <Breadcrumb items={[clinic, patients(), { label: "Leila Trabelsi", href: LINK }, { label: "Appointments" }]} />,
    <Breadcrumb items={[clinic, patients(), { label: "Leila Trabelsi" }]} />,
    <Breadcrumb items={[clinic, patients("is-hover"), { label: "Leila Trabelsi" }]} />,
    <Breadcrumb items={[clinic, patients("is-focus"), { label: "Leila Trabelsi" }]} />,
    <Breadcrumb items={[clinic, patients(), { label: "Mohamed Amine Ben Abdelkader El Ouaer" }]} />,
    <Breadcrumb items={[clinic, patients(), { label: "Leila Trabelsi" }]} />,
    // Dark theme.
    <Breadcrumb items={[clinic, patients(), { label: "Leila Trabelsi" }]} />,
  ],
};

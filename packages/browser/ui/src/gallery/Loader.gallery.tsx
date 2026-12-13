import type { Gallery } from "./types";
import Loader, { LoaderInline, Skeleton, SkeletonRow, Spinner } from "../components/Loader";

export const gallery: Gallery = {
  root: ["dn-spinner", "dn-loader-inline", "dn-loader", "dn-skeleton", "dn-skeleton-row"],
  items: [
    // Spinner sizes
    <Spinner size="sm" />,
    <Spinner />,
    <Spinner size="lg" />,
    <Spinner size="2xl" />,
    // Inline loading
    <LoaderInline>Loading your appointments...</LoaderInline>,
    <LoaderInline>Loading the free times...</LoaderInline>,
    // Full page, inside the shell
    <Loader />,
    // Skeleton blocks (the previews' demo widths are layout helpers, left out)
    <Skeleton variant="text" />,
    <Skeleton variant="avatar" />,
    <LoaderInline>Loading data...</LoaderInline>,
    <SkeletonRow />,
    <SkeletonRow />,
    <SkeletonRow />,
    // Dark theme
    <LoaderInline>Loading the free times...</LoaderInline>,
    <Loader />,
    <SkeletonRow />,
  ],
};

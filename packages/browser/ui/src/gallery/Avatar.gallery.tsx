import type { Gallery } from "./types";
import Avatar, { AvatarRow } from "../components/Avatar";

export const gallery: Gallery = {
  root: ["dn-avatar", "dn-avatar-row"],
  items: [
    // Sizes
    <Avatar size="sm" name="Nadia Ferchichi" />,
    <Avatar name="Imen Gharbi" />,
    <Avatar size="md" name="Karim Mansour" />,
    <Avatar size="lg" name="Nadia Ferchichi" />,
    <Avatar size="xl" name="Dr. Amira Ben Salah" />,
    <Avatar size="2xl" name="Dr. Amira Ben Salah" />,
    // With a name
    <AvatarRow name="Leila Trabelsi" />,
    <AvatarRow name="Mehdi Ben Ali" size="md" meta="Born 30 May 1983" />,
    <AvatarRow name="Nadia Ferchichi" size="lg" meta="nadia.ferchichi@example.test" />,
    // Dark theme
    <Avatar size="sm" name="Nadia Ferchichi" />,
    <Avatar name="Mehdi Ben Ali" />,
    <Avatar size="lg" name="Nadia Ferchichi" />,
    <AvatarRow name="Leila Trabelsi" />,
  ],
};

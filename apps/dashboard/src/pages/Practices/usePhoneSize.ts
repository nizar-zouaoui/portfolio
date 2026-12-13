import { useIsPhone } from "@nizar-repo/ui";

/** lg on a phone (48px, full width where a board draws it), md on a desktop. */
const usePhoneSize = () => {
  const phone = useIsPhone();
  return { phone, size: phone ? ("lg" as const) : ("md" as const) };
};

export default usePhoneSize;

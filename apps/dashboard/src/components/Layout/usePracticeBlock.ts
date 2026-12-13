import { useQuery } from "@tanstack/react-query";
import useAccess from "contexts/AuthContext/useAccess";
import Api from "sdks";

import { READ_AVAILABILITY, READ_OWN_PRACTICE } from "helpers/clinicAccess";

/** The keys the Practice and Booking settings pages read the same data with (one cache). */
const MY_PRACTICE_KEY = ["practices", "mine"] as const;
const BOOKING_SETTINGS_KEY = ["booking-settings"] as const;

/**
 * The practice block at the sidebar's foot: the practice's name, and its
 * city and time zone ("Tunis · Africa/Tunis") when they are known. None
 * without a practice, without the right to read it, or while it loads.
 */
const usePracticeBlock = (): { name: string; place?: string } | undefined => {
  const { can, practiceId } = useAccess();
  const { data: practice } = useQuery({
    queryKey: MY_PRACTICE_KEY,
    queryFn: async () => (await Api.practicesSDK.getMyPractice()) ?? null,
    enabled: Boolean(practiceId) && can(READ_OWN_PRACTICE),
    refetchOnWindowFocus: false,
    retry: false,
  });
  const { data: settings } = useQuery({
    queryKey: BOOKING_SETTINGS_KEY,
    queryFn: async () => (await Api.medicalHistoriesSDK.getBookingSettings()) ?? null,
    enabled: Boolean(practiceId) && can(READ_AVAILABILITY),
    refetchOnWindowFocus: false,
  });
  if (!practiceId || !practice?.name) return undefined;
  const place = [practice.address?.city, settings?.timezone].filter(Boolean).join(" · ");
  return { name: practice.name, place: place || undefined };
};

export default usePracticeBlock;

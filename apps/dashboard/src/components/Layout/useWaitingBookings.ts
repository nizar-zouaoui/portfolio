import { APPOINTMENT_STATUS } from "@nizar-repo/medical-histories-types/enums";
import { useQuery } from "@tanstack/react-query";
import useAccess from "contexts/AuthContext/useAccess";
import { ONLINE_BOOKINGS_PAGE_SIZE } from "pages/OnlineBookings/bookingFormat";
import Api from "sdks";

import { READ_APPOINTMENTS } from "helpers/clinicAccess";

/**
 * The Online bookings list query (GET /appointments/online), with the key
 * and the request of `pages/OnlineBookings/OnlineBookings.tsx`, so that the
 * page and the sidebar share one cache entry: the page's first view (no
 * status filter, page 1) is the list the sidebar counts. The page can use it
 * as `useQuery({ ...onlineBookingsQuery(status, page), placeholderData:
 * keepPreviousData, refetchOnWindowFocus: false })`.
 */
export const onlineBookingsQuery = (status: "" | APPOINTMENT_STATUS, page: number) => ({
  queryKey: ["online-bookings", status, page] as const,
  queryFn: () =>
    Api.medicalHistoriesSDK.getOnlineAppointments({
      query: {
        page,
        limit: ONLINE_BOOKINGS_PAGE_SIZE,
        ...(status && { status }),
      },
    }),
});

/**
 * The number next to "Online bookings" (proposal P21): the bookings of the
 * list the Online bookings page loads first that are still Booked and in no
 * patient record, waiting to be linked. Undefined (no pill) while it loads,
 * when it fails, without a practice, or without the right to read
 * appointments. No new endpoint: it is the page's own list.
 */
const useWaitingBookings = (): number | undefined => {
  const { can, practiceId } = useAccess();
  const { data } = useQuery({
    ...onlineBookingsQuery("", 1),
    enabled: Boolean(practiceId) && can(READ_APPOINTMENTS),
    refetchOnWindowFocus: false,
  });
  if (!data?.items) return undefined;
  return data.items.filter(
    (booking) => booking.status === APPOINTMENT_STATUS.BOOKED && !booking.medicalHistoryId
  ).length;
};

export default useWaitingBookings;

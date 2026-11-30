import { router } from "init";
import "./acts";
import "./medical-histories";
import "./appointments";
import "./availability";
import "./publicBooking";
import "./bookings";

// Each module registers its routes on the shared router when imported.
// (Mounting the router on itself, as before, made any unmatched path recurse
// until "Maximum call stack size exceeded".)
export default router;

import { router } from "init";
import "./practices";

// The practices module registers its routes on the shared router when
// imported (never mount the router on itself: an unmatched path would
// recurse).
export default router;

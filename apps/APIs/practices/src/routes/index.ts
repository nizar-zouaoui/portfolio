import { router } from "init";
import "./practices";
import "./doctorApplications";
import "./doctorProfiles";
// Public, no token (clearly separated: see the file).
import "./publicDoctors";

// Each module registers its routes on the shared router when imported (never mount the router on itself: an unmatched path would
// recurse).
export default router;

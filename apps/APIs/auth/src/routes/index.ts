import { router } from "init";
// Each module registers its routes on the shared router when imported.
// (Mounting the router on itself, as before, made any unmatched path recurse
// until "Maximum call stack size exceeded".)
import "./roles";
import "./users";
import "./auth";

export default router;

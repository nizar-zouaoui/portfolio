import { router } from "init";
import "./patients";

// The patients module registers its routes on the shared router when
// imported. (Mounting the router on itself, as before, made any unmatched
// path recurse until "Maximum call stack size exceeded".)
export default router;

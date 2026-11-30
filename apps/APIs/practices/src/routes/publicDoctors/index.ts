import * as publicController from "controllers/publicDoctors";
import { router } from "init";
import * as profilesValidator from "validators/doctorProfiles";

// ===========================================================================
// PUBLIC ROUTES: NO TOKEN.
// Anyone may call these, signed in or not. They must never use protectRoute,
// authenticate or requirePractice, and they answer only the public fields of
// listed doctors whose practice is ACTIVE (helpers/publicDoctors.ts). The
// gateway rate-limits /api/v1/practices/public (nginx/conf.d/default.conf).
// ===========================================================================
const BASE_ROUTE = "/public/doctors";

router.get(
  `${BASE_ROUTE}`,
  profilesValidator.publicDoctorsQueryValidator,
  publicController.searchDoctors
);
router.get(`${BASE_ROUTE}/:slug`, publicController.getDoctor);
// Not /public/doctors/by-id: "by-id" is a possible doctor slug.
router.get(
  "/public/doctors-by-id",
  profilesValidator.doctorsByIdQueryValidator,
  publicController.getDoctorsById
);

export default router;

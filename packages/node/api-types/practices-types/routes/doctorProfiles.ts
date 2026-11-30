import {
  DoctorProfileMineBody,
  LeanDoctorProfileDocument,
  PublicDoctor,
  PublicDoctorsPage,
  PublicDoctorsQuery,
} from "../models/doctorProfiles";

export type DoctorProfileRouteTypes = {
  /** The caller's own profile: the account and practice come from the token. */
  "/doctor-profiles/mine": {
    GET: {
      response: LeanDoctorProfileDocument;
    };
    PUT: {
      body: DoctorProfileMineBody;
      response: LeanDoctorProfileDocument;
    };
  };
  /** Public, no token: listed doctors of active practices. */
  "/public/doctors": {
    GET: {
      query: PublicDoctorsQuery;
      response: PublicDoctorsPage;
    };
  };
  "/public/doctors/:slug": {
    GET: {
      params: { slug: string };
      response: PublicDoctor;
    };
  };
};

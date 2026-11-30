import { FullUserType, IUser, LeanUserDocument } from "../models/users";
export type UserRouteTypes = {
  "/users/": {
    POST: {
      /** roleId defaults to the USER role. Only GOD may give the GOD role. */
      body: IUser & { roleId?: string };
      response: string;
    };
    GET: {
      response: LeanUserDocument[];
    };
  };
  "/users/:id": {
    PATCH: {
      /**
       * `practiceId`: a 24-hex practice id sets the account's practice, null
       * clears it, absent leaves it as it is. Only on this admin route.
       */
      body: Partial<IUser> & { practiceId?: string | null };
      response: string;
      params: {
        id: string;
      };
    };
    DELETE: {
      response: string;
      params: {
        id: string;
      };
    };
    GET: {
      response: FullUserType;
      params: {
        id: string;
      };
    };
  };
  "/users/me": {
    GET: {
      response: FullUserType;
    };
    PATCH: {
      body: Partial<IUser>;
      response: string;
    };
  };
};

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
      body: Partial<IUser>;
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

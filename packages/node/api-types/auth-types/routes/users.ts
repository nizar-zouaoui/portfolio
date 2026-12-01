import {
  FullUserType,
  IUser,
  LeanUserDocument,
  UserContact,
  UserEmailConfirmation,
  UserProfileUpdate,
} from "../models/users";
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
  /**
   * Service route of the practices API (its service token only): makes the
   * account a DOCTOR of `practiceId` in one update. Same practice again: 200,
   * nothing changes. GOD accounts and accounts of another practice: 409.
   */
  "/users/:id/practice-membership": {
    POST: {
      body: { practiceId: string };
      response: string;
      params: {
        id: string;
      };
    };
  };
  /**
   * Service route of the notifications API (its service token only): what
   * an email to the account needs, read at send time. Unknown account: 404.
   */
  "/users/:id/contact": {
    GET: {
      response: UserContact;
      params: {
        id: string;
      };
    };
  };
  /**
   * Service route of the medical-histories API (its service token only):
   * whether the account's address is confirmed now. Unknown account: 404.
   */
  "/users/:id/email-confirmation": {
    GET: {
      response: UserEmailConfirmation;
      params: {
        id: string;
      };
    };
  };
  "/users/me": {
    GET: {
      response: FullUserType;
    };
    /**
     * `username`, `email` and the profile fields (`fullName`, `birthDate`,
     * `phoneNumber`; null or "" clears one). Nothing else is ever written:
     * not the role, not the practice.
     *
     * A new `email` needs `currentPassword` in the same request (403 when it
     * is wrong, counted like a failed login). It does not replace the login
     * address: it becomes the account's `pendingEmail`, a link goes to it
     * and a notice to the current address; the change happens when that
     * link is used.
     */
    PATCH: {
      body: Partial<IUser> & UserProfileUpdate & { currentPassword?: string };
      response: string;
    };
  };
  /** Cancels the pending address change, if any (its link stops working). 200. */
  "/users/me/pending-email": {
    DELETE: {
      response: string;
    };
  };
};

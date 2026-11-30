import {
  AuthRouteTypes,
  RoleRouteTypes,
  UserRouteTypes,
} from "@nizar-repo/auth-types";
import ApiSDK from "@nizar-repo/server-sdk";
import ServerSDK from "@nizar-repo/server-sdk/sdk";

const isClientRequest = typeof window !== "undefined";

const suffix = "/v1/auth";

const _baseUrl = !isClientRequest
  ? `http://auth:3000/api${suffix}`
  : `/api${suffix}`;

export class AuthSDK extends ServerSDK {
  private baseUrl: string;

  constructor(api: ApiSDK) {
    super(api);
    this.baseUrl = api.baseURL.force
      ? api.baseURL.hostname + suffix
      : _baseUrl;
  }
  private handleAuthResponse(token: { accessToken: string }) {
    this.setBearerToken(token.accessToken);
  }

  async classicSignIn({
    body,
  }: {
    body: AuthRouteTypes["/auth/classic/login/"]["POST"]["body"];
  }) {
    const { data } = await this.api.post<
      AuthRouteTypes["/auth/classic/login/"]["POST"]["response"]
    >(`${this.baseUrl}/auth/classic/login`, body);
    this.handleAuthResponse(data);
    return data;
  }

  async classicSignUp({
    body,
  }: {
    body: AuthRouteTypes["/auth/classic/sign-up/"]["POST"]["body"];
  }) {
    const { data } = await this.api.post<
      AuthRouteTypes["/auth/classic/sign-up/"]["POST"]["response"]
    >(`${this.baseUrl}/auth/classic/sign-up`, body);
    this.handleAuthResponse(data);
    return data;
  }

  /**
   * Renews a session from its refresh token: a new access token, and a new
   * refresh token when the API rotated it (`refreshToken` is absent
   * otherwise: keep the one you have). Server code only: no browser code
   * ever holds a refresh token.
   */
  async refresh({
    body,
  }: {
    body: AuthRouteTypes["/auth/refresh/"]["POST"]["body"];
  }) {
    const { data } = await this.api.post<
      AuthRouteTypes["/auth/refresh/"]["POST"]["response"]
    >(`${this.baseUrl}/auth/refresh`, body);
    this.handleAuthResponse(data);
    return data;
  }

  /** Ends the session of a refresh token (204 whether there was one or not). */
  async logout({
    body,
  }: {
    body: AuthRouteTypes["/auth/logout/"]["POST"]["body"];
  }) {
    await this.api.post(`${this.baseUrl}/auth/logout`, body);
  }

  /** Ends every session of the account of the bearer token. */
  async logoutAll() {
    await this.api.post(`${this.baseUrl}/auth/logout-all`);
  }

  async getRoles() {
    const { data } =
      await this.api.get<RoleRouteTypes["/roles/"]["GET"]["response"]>(
        `${this.baseUrl}/roles`
      );
    return data;
  }

  async createRole({
    body,
  }: {
    body: RoleRouteTypes["/roles/"]["POST"]["body"];
  }) {
    const { data } = await this.api.post<
      RoleRouteTypes["/roles/"]["POST"]["response"]
    >(`${this.baseUrl}/roles`, body);
    return data;
  }

  async getRole({
    params,
  }: {
    params: RoleRouteTypes["/roles/:id"]["GET"]["params"];
  }) {
    const { data } = await this.api.get<
      RoleRouteTypes["/roles/:id"]["GET"]["response"]
    >(`${this.baseUrl}/roles/${params.id}`);
    return data;
  }

  async editRole({
    body,
    params,
  }: {
    body: RoleRouteTypes["/roles/:id"]["PATCH"]["body"];
    params: RoleRouteTypes["/roles/:id"]["PATCH"]["params"];
  }) {
    const { data } = await this.api.patch<
      RoleRouteTypes["/roles/:id"]["PATCH"]["response"]
    >(`${this.baseUrl}/roles/${params.id}`, body);
    return data;
  }

  async deleteRole({
    params,
  }: {
    params: RoleRouteTypes["/roles/:id"]["DELETE"]["params"];
  }) {
    const { data } = await this.api.delete<
      RoleRouteTypes["/roles/:id"]["DELETE"]["response"]
    >(`${this.baseUrl}/roles/${params.id}`);
    return data;
  }

  async assignRole({
    body,
  }: {
    body: RoleRouteTypes["/roles/assign-role"]["POST"]["body"];
  }) {
    const { data } = await this.api.post<
      RoleRouteTypes["/roles/assign-role"]["POST"]["response"]
    >(`${this.baseUrl}/roles/assign-role`, body);
    return data;
  }

  async getUsers() {
    const { data } =
      await this.api.get<UserRouteTypes["/users/"]["GET"]["response"]>(
        `${this.baseUrl}/users`
      );
    return data;
  }

  async createUser({
    body,
  }: {
    body: UserRouteTypes["/users/"]["POST"]["body"];
  }) {
    const { data } = await this.api.post<
      UserRouteTypes["/users/"]["POST"]["response"]
    >(`${this.baseUrl}/users`, body);
    return data;
  }

  async getUser({
    params,
  }: {
    params: UserRouteTypes["/users/:id"]["GET"]["params"];
  }) {
    const { data } = await this.api.get<
      UserRouteTypes["/users/:id"]["GET"]["response"]
    >(`${this.baseUrl}/users/${params.id}`);
    return data;
  }

  async editUser({
    body,
    params,
  }: {
    body: UserRouteTypes["/users/:id"]["PATCH"]["body"];
    params: UserRouteTypes["/users/:id"]["PATCH"]["params"];
  }) {
    const { data } = await this.api.patch<
      UserRouteTypes["/users/:id"]["PATCH"]["response"]
    >(`${this.baseUrl}/users/${params.id}`, body);
    return data;
  }

  async deleteUser({
    params,
  }: {
    params: UserRouteTypes["/users/:id"]["DELETE"]["params"];
  }) {
    const { data } = await this.api.delete<
      UserRouteTypes["/users/:id"]["DELETE"]["response"]
    >(`${this.baseUrl}/users/${params.id}`);
    return data;
  }

  async getMe() {
    const { data } =
      await this.api.get<UserRouteTypes["/users/me"]["GET"]["response"]>(
        `${this.baseUrl}/users/me`
      );
    return data;
  }

  async editMe({
    body,
  }: {
    body: UserRouteTypes["/users/me"]["PATCH"]["body"];
  }) {
    const { data } = await this.api.patch<
      UserRouteTypes["/users/me"]["PATCH"]["response"]
    >(`${this.baseUrl}/users/me`, body);
    return data;
  }
}

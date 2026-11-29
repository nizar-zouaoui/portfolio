import ApiSDK from "./index";

export default abstract class ServerSDK {
  protected api: ApiSDK["api"];

  protected setBearerToken: ApiSDK["setBearerToken"];

  constructor(api: ApiSDK) {
    if (!(api instanceof ApiSDK))
      throw new Error("Api needs to be inititated with an ApiSDK");
    this.api = api.api;
    this.setBearerToken = api.setBearerToken;
  }
}

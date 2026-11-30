/**
 * Which proxy Express may believe about the client address (`req.ip`).
 *
 *   import { trustProxyFromEnv } from "@nizar-repo/custom-router/trustProxy";
 *   app.set("trust proxy", trustProxyFromEnv());
 *
 * The APIs sit behind one Nginx gateway, which sets
 * `X-Forwarded-For: $proxy_add_x_forwarded_for`, that is whatever the client
 * sent followed by the address Nginx itself saw. Only that last entry is
 * trustworthy; everything before it is client-supplied and can be forged.
 *
 * So exactly one hop is trusted, and only when the connection itself comes
 * from an address listed in `TRUSTED_PROXIES`:
 *
 * - connection from a trusted proxy: `req.ip` is the last `X-Forwarded-For`
 *   entry (the one the gateway added), or the connection address when the
 *   header is missing. Earlier entries are ignored, so a client cannot choose
 *   its address by sending its own `X-Forwarded-For` through the gateway.
 * - connection from anywhere else: `X-Forwarded-For` is ignored and `req.ip`
 *   is the connection address.
 *
 * `TRUSTED_PROXIES` is a comma-separated list of `loopback`, IP addresses and
 * CIDR ranges, or `none`. Default: `loopback,172.16.0.0/12`. Docker Desktop
 * (Windows, macOS) delivers the gateway's connections to the host from the
 * loopback address; on Linux they come from a Docker bridge network, which
 * Docker allocates from 172.16.0.0/12 by default.
 *
 * Consequence in development, where the APIs also listen on their own ports
 * (4001, 4005, 4006, 4007) on every interface: a process on the same machine that
 * calls an API directly connects from loopback and may set
 * `X-Forwarded-For` to any address. From another machine (a LAN address
 * outside the list) the header is ignored.
 */
import { BlockList, isIP } from "node:net";

export const DEFAULT_TRUSTED_PROXIES = "loopback,172.16.0.0/12";

export type TrustProxyFunction = (address: string, hop: number) => boolean;

/** `::ffff:127.0.0.1` (an IPv4 client on a dual-stack socket) -> `127.0.0.1`. */
export const unmapIPv4 = (address: string) => {
  const mapped = /^::ffff:(\d+\.\d+\.\d+\.\d+)$/i.exec(address);
  return mapped ? mapped[1] : address;
};

const ipFamily = (address: string): "ipv4" | "ipv6" | undefined => {
  const version = isIP(address);
  if (version === 4) return "ipv4";
  if (version === 6) return "ipv6";
  return undefined;
};

/** Parses `TRUSTED_PROXIES`; throws on an entry that is not an address or range. */
export const trustedProxyList = (value: string): BlockList => {
  const list = new BlockList();
  const entries = value
    .split(",")
    .map((entry) => entry.trim())
    .filter(Boolean);
  for (const entry of entries) {
    if (entry === "none") continue;
    if (entry === "loopback") {
      list.addSubnet("127.0.0.0", 8, "ipv4");
      list.addAddress("::1", "ipv6");
      continue;
    }
    const [address, prefix, ...rest] = entry.split("/");
    const family = ipFamily(unmapIPv4(address));
    const bits = prefix === undefined ? undefined : Number(prefix);
    const maxBits = family === "ipv4" ? 32 : 128;
    if (
      !family ||
      rest.length > 0 ||
      (bits !== undefined &&
        (!Number.isInteger(bits) || bits < 0 || bits > maxBits))
    )
      throw new Error(
        `TRUSTED_PROXIES: "${entry}" is not loopback, none, an IP address or a CIDR range`
      );
    if (bits === undefined) list.addAddress(unmapIPv4(address), family);
    else list.addSubnet(unmapIPv4(address), bits, family);
  }
  return list;
};

/** True when `address` is one of the trusted proxies. */
export const isTrustedProxy = (list: BlockList, address: string) => {
  const unmapped = unmapIPv4(address);
  const family = ipFamily(unmapped);
  return family !== undefined && list.check(unmapped, family);
};

/**
 * The value for `app.set("trust proxy", ...)`: trusts hop 0 (the connection)
 * when it comes from a trusted proxy, and never any hop beyond it.
 */
export const trustProxyFromEnv = (
  env: NodeJS.ProcessEnv = process.env
): TrustProxyFunction => {
  const list = trustedProxyList(
    env.TRUSTED_PROXIES?.trim() ? env.TRUSTED_PROXIES : DEFAULT_TRUSTED_PROXIES
  );
  return (address, hop) => hop === 0 && isTrustedProxy(list, address);
};

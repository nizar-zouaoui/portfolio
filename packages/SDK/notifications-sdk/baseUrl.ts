/**
 * Where the notifications API is. Never through the Nginx gateway, which has
 * no route to it: outside production on its own port on this machine, in
 * production the notifications service on the internal network (port 3000,
 * as the other services there).
 */
export const notificationsApiBaseUrl = () =>
  process.env.NODE_ENV === "production"
    ? "http://notifications:3000/api/v1/notifications"
    : "http://localhost:4008/api/v1/notifications";

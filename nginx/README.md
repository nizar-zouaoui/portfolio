# nginx

## Title & Description

Reverse proxy and TLS termination configuration for the Dentini application. It consolidates the frontends and APIs behind `https://localhost:3000`, applies H5BP performance/security includes, and forwards traffic to local app processes.

## Tech Stack

- Nginx
- H5BP modular include configs
- A self-signed local TLS certificate, generated per machine by `pnpm certs` (not committed; for local development only)

## Internal Dependencies

- Proxies traffic to runtime services started outside container:
  - Next app on `3001`
  - Dashboard app on `3002`
  - Auth API on `4001`
  - Patients API on `4005`
  - Medical-histories API on `4006`
  - Practices API on `4007`

Linked docs:

- Client app: [../apps/client/README.md](../apps/client/README.md)
- Dashboard app: [../apps/dashboard/README.md](../apps/dashboard/README.md)
- APIs workspace: [../apps/APIs/README.md](../apps/APIs/README.md)
- Dockerfiles: [../dockerfiles/README.md](../dockerfiles/README.md)
- Dev compose environment: [../dev-env/README.md](../dev-env/README.md)

## Environment Variables

No environment variables are directly referenced in Nginx configuration files.

## Available Scripts

No local scripts defined in this directory.

## Infrastructure & Deployment

- `nginx.conf` defines global worker/http settings and includes `conf.d/*.conf`.
- `conf.d/default.conf` active routing:
  - `listen 80` -> redirect to `https://$host:3000$request_uri`
  - `listen 443 ssl`
  - Every upstream is an `upstream` block (`auth_api`, `patients_api`, `medical_histories_api`, `practices_api`, `next_client`, `dashboard_vite`) with **connection reuse**: `keepalive 32` idle connections per worker, `keepalive_timeout 4s` (below the 5-second keep-alive timeout of Node's servers, so Nginx never reuses a connection the app is closing), `keepalive_requests 1000`; HTTP/1.1 and an empty `Connection` header to the upstreams (`map $http_upgrade $connection_upgrade`), `Connection: upgrade` only for WebSocket handshakes (Next's `/_next/hmr`, Vite's socket under `/dashboard`). Before, every request opened a new upstream connection: about 160 per dashboard page load in development, and the e2e suite left 12,000 to 16,000 sockets in TIME_WAIT and ran out of ports (F108).
  - Request headers pass unchanged (`Cookie`, `Origin`, `Sec-Fetch-*`, `X-CSRF-Token`); Nginx sets `X-Forwarded-For: $proxy_add_x_forwarded_for`, `X-Forwarded-Proto: https` and `Host: $http_host` for every location (no location sets headers of its own, so none loses them; before P29 the `/` location set only `X-Forwarded-Proto` and so sent the Next app no `X-Forwarded-For`). `large_client_header_buffers 4 16k`: a request header line may be 16 KB (the session cookies are about 3.2 KB for a DOCTOR, plus 2.7 KB while an old `API_TOKEN` cookie is still sent).
  - `/api/v1/auth` -> `http://host.docker.internal:4001`, except the routes that answer tokens or take a refresh token in their body: `~* ^/api/v1/auth/auth/(classic/login|classic/sign-up|refresh|logout|email/confirm|password/forgot|password/reset)/?$` answers `404 {"message":"Route not found"}` (P29 round 2; `email/confirm` since email step 2, `password/forgot` and `password/reset` since step 3: browsers use the Next server's `/api/email/confirm` and `/api/password/*`, which check the Origin like login). No browser calls them any more (the Next server calls the auth API directly, `AUTH_API_URL`), so a page of this origin, an injected script included, cannot obtain tokens through the gateway. Matching is case-insensitive (Express routes are) on the decoded, slash-merged path. `/auth/logout-all` stays reachable.
  - `/api/v1/patients` -> `http://host.docker.internal:4005`
  - `/api/v1/medical-histories` -> `http://host.docker.internal:4006`
  - `/api/v1/practices` -> `http://host.docker.internal:4007` (added with the practices API: rebuild the development gateway image, `dev-env-web-1`, after pulling it, or `/api/v1/practices` is answered by the Next app instead)
  - `/api/v1/practices/public` -> `http://host.docker.internal:4007`, rate limited (see [Rate limit on the public doctor routes](#rate-limit-on-the-public-doctor-routes))
  - `/api/v1/medical-histories/public` -> `http://host.docker.internal:4006`, rate limited (see [Rate limit on the public booking routes](#rate-limit-on-the-public-booking-routes))
  - `/dashboard` -> `https://host.docker.internal:3002`
  - `/_next/webpack-hmr` -> `http://host.docker.internal:3001/_next/webpack-hmr`
  - `/` -> `http://host.docker.internal:3001`
  - `proxy_buffer_size 16k` (and `proxy_buffers`, `proxy_busy_buffers_size`): room for the session cookies in upstream response headers. A DOCTOR's JWT is about 2.7 KB and `/api/session` sets it with the other session cookies; with the default 4 KB buffer Nginx answered 502 (`upstream sent too big header`) and a DOCTOR could not sign in. After pulling this change, rebuild the development gateway image (`dev-env-web-1`) so it uses the new config; until then a DOCTOR cannot sign in through it.
- TLS assets live under `cert/` (`localhost3000.crt`, `localhost3000.key`). They are generated per machine, ignored by git and **not part of the gateway image**: the compose files mount the folder at `/etc/nginx/cert` read-only (`../nginx/cert:/etc/nginx/cert:ro`), and the root `.dockerignore` keeps `nginx/cert` out of the build context. See [Development TLS certificate](#development-tls-certificate).
- After pulling P29, rebuild the development gateway image (`cd dev-env && docker compose build web && docker compose up -d --no-deps web`): without the keep-alive upstreams it still works, but the `/` location sends the Next app no `X-Forwarded-For`, so every browser's login counts under one address.
- Checked with `nginx -t` in a throwaway container of the gateway image (`--network none`, `--add-host host.docker.internal:127.0.0.1`, this folder mounted read-only).
- The end-to-end tests build their own gateway from this folder (`dental-clinic-test-gateway`, see [../e2e/README.md](../e2e/README.md)).

## Rate limit on the public doctor routes

The practices API's public routes (`GET /api/v1/practices/public/doctors` and `/public/doctors/:slug`) need no token, so the gateway limits them per client address:

```nginx
limit_req_zone $binary_remote_addr zone=public_api:10m rate=10r/s;   # http level, top of conf.d/default.conf
location /api/v1/practices/public {
    limit_req zone=public_api burst=40 nodelay;
    limit_req_status 429;
    ...
}
```

- **Numbers:** 10 requests per second per address on average, and a burst of 40 requests answered at once (`nodelay`) before the 41st extra one is refused with **429**. The bucket refills at 10 per second, so after a burst a visitor is back to full speed within 4 seconds.
- **Why these numbers:** a person browsing the doctor search makes one API request per page (the search page or a doctor page, each rendered on the server with one call); even fast clicking stays far below 10 per second. The end-to-end suite makes fewer than ten public calls in its whole run. A script that scrapes the whole list as fast as it can is slowed to 10 pages per second. The zone (`10m`) holds about 160,000 addresses.
- **Only these paths:** Nginx picks the longest matching prefix, so the rest of `/api/v1/practices` (the doctors' and administrators' routes, which need a token) is not limited by this zone.
- **Who counts as one address:** the address that connects to the gateway. In development, the Next client renders the doctor pages on the server and calls the API through this gateway, so all visitors' page views share the Next server's address (on Docker Desktop, every browser of the machine also arrives from one Docker address). The burst still covers normal use there. In production the client's server code calls the practices API on the internal network (`http://practices:3000`), not through this gateway, so the limit applies to whoever calls the public API from outside.
- **After pulling this change:** rebuild the development gateway image (`cd dev-env && docker compose build web && docker compose up -d --no-deps web`); the e2e suite builds its gateway from this same folder (`dental-clinic-test-gateway`, `dev-env/docker-compose.test.yml`), so it uses the same limit.

## Rate limit on the public booking routes

The medical-histories API's public booking routes (`GET /api/v1/medical-histories/public/doctors/:doctorId/booking-info` and `/public/doctors/:doctorId/slots`, build step 5a) need no token either. They have their own, stricter zone:

```nginx
limit_req_zone $binary_remote_addr zone=public_booking:10m rate=5r/s;   # http level, top of conf.d/default.conf
location /api/v1/medical-histories/public {
    limit_req zone=public_booking burst=20 nodelay;
    limit_req_status 429;
    ...
}
```

- **Numbers:** 5 requests per second per address on average, a burst of 20 answered at once (`nodelay`), then **429**. The bucket refills in 4 seconds.
- **Why stricter than the doctor search:** every slots request computes the free times from the doctor's hours, closed days and booked appointments (several database reads), so a scraper costs more per request. A patient picking a time asks for the booking information once and then one week of slots per week it looks at, far below 5 per second. The end-to-end suite makes about ten such calls in its whole run.
- **A separate zone:** the doctor search and the booking routes do not share a bucket, so browsing doctors never uses up the booking allowance (and back).
- **Only these paths:** the longest prefix wins, so the rest of `/api/v1/medical-histories` (clinical routes, with a token) is not limited by it.
- **Who counts as one address:** as for the doctor search above.
- **After pulling this change:** rebuild the development gateway image (`cd dev-env && docker compose build web && docker compose up -d --no-deps web`). Until then the old config serves these paths through the general `/api/v1/medical-histories` location, unlimited; everything still works.

## Production: HTTPS only, with HSTS

The session cookies are named `__Host-…` (Secure, `Path=/`, no `Domain`), so neither a plain-HTTP response nor a sibling subdomain can plant one. Production must also:
- serve the application over HTTPS only: the port-80 server may only redirect to HTTPS (as here), never proxy to the apps;
- send `Strict-Transport-Security: max-age=31536000; includeSubDomains` (and consider preloading) on every HTTPS response, so a browser never makes a plain-HTTP request to the site after its first visit.

The development gateway deliberately sends **no** HSTS header: browsers apply HSTS for `localhost` to every port, which would break other local projects served over plain HTTP.

## Development TLS certificate

No certificate or private key is stored in the repository. Each machine generates its own:

```bash
pnpm certs            # from the repo root; same as: node scripts/dev-cert.mjs
pnpm certs --force    # regenerate even though the current one is still valid
```

- **What it writes:** `nginx/cert/localhost3000.crt` and `localhost3000.key`: one self-signed certificate (EC P-256, valid 365 days, `CN=localhost`, subject alternative names `localhost`, `127.0.0.1` and `::1`, usable as a TLS server certificate only, not as a CA). The key is readable by its owner only where the operating system supports it (mode 600 on Linux and macOS; on Windows it lives in your user profile).
- **When it runs by itself:** `pnpm start`, `make compose-dev` and `pnpm test:e2e` call it first, and the CI workflow runs `pnpm certs` before it starts the test gateway. It is idempotent: it does nothing while a certificate that covers `localhost`, matches its key and is valid for at least 30 more days exists, and it regenerates one that is missing, unreadable, expired, about to expire, or any with `--force`. When it regenerates, it also removes the leftovers of the old root-CA files (`rootCA.*`, `*.csr`, `cert.conf`, `csr.conf`) from the folder.
- **Which openssl:** the `openssl` on your PATH. When there is none, it runs openssl inside the Nginx image the gateway uses (the reference is read from the `FROM` line of [`dockerfiles/dockerfile.proxy-balancer`](../dockerfiles/dockerfile.proxy-balancer), so it lives in one place) with `docker run --rm -v <nginx/cert>:/out --entrypoint openssl <image> ...`. `DEV_CERT_USE_DOCKER=1 pnpm certs` forces the Docker route. With neither openssl nor Docker it stops with a message saying so.
- **Self-signed:** a browser shows a certificate warning for `https://localhost:3000` until you trust the certificate (below). The apps and the tests do not need it trusted.
- **After the certificate is renewed** (once a year, or after `--force`), restart what loaded it: the dashboard's Vite dev server reads it at start-up, and the gateway too, so run `docker compose restart web` in `dev-env/`.

### After pulling this change (existing development gateway)

The development gateway container (`dev-env-web-1`) used to carry the certificate inside its image and now mounts the folder, so it must be recreated once. From `dev-env/`, after `pnpm certs` has run (`pnpm start` and `make compose-dev` run it too):

```bash
cd dev-env
docker compose build web
docker compose up -d --no-deps web
```

`--no-deps` leaves the database container alone. Until you do this, the old container keeps serving the old, expired certificate from its image.

### Trusting the certificate (optional)

This is your own choice and changes your machine's trust store; the repository and its scripts never do it for you. Skip it if you can live with the browser warning. Trust only the file generated on **this** machine, and remove it from the trust store again when you no longer need it. Because the certificate is its own issuer, trusting it trusts exactly this certificate and nothing else; whoever has `localhost3000.key` could impersonate `localhost` to your browser, so keep that file private.

- **Windows (current user):** double-click `nginx\cert\localhost3000.crt`, choose *Install Certificate*, store location *Current User*, then *Place all certificates in the following store* and pick *Trusted Root Certification Authorities*. Or in PowerShell: `Import-Certificate -FilePath nginx\cert\localhost3000.crt -CertStoreLocation Cert:\CurrentUser\Root` (Windows asks you to confirm). To remove it: open `certmgr.msc`, *Trusted Root Certification Authorities*, *Certificates*, and delete the entry named `localhost` whose expiry date matches your file (or list them with `Get-ChildItem Cert:\CurrentUser\Root | Where-Object Subject -eq 'CN=localhost'` and `Remove-Item` the right one). Edge and Chrome use the Windows store; Firefox does not (below).
- **macOS:** `security add-trusted-cert -r trustRoot -k ~/Library/Keychains/login.keychain-db nginx/cert/localhost3000.crt` (or open the file in Keychain Access, add it to *login* and set *Always Trust*). To remove it: `security delete-certificate -c localhost ~/Library/Keychains/login.keychain-db` (or delete it in Keychain Access).
- **Linux:** Chrome and Chromium use the NSS database: `certutil -d sql:$HOME/.pki/nssdb -A -t "C,," -n dentini-dev -i nginx/cert/localhost3000.crt`, removed with `certutil -d sql:$HOME/.pki/nssdb -D -n dentini-dev`. System-wide on Debian and Ubuntu: copy it to `/usr/local/share/ca-certificates/dentini-dev.crt` and run `sudo update-ca-certificates`; to undo, delete the file and run `sudo update-ca-certificates --fresh`.
- **Firefox (any system):** it keeps its own store. Open `https://localhost:3000`, choose *Advanced*, *Accept the Risk and Continue*, or import the file under *Settings, Privacy & Security, View Certificates, Authorities*; remove it in the same dialog.

Regenerating the certificate creates a new one, so a trusted copy has to be replaced.

### The old committed keys

Earlier versions of this repository committed a root CA (`rootCA.crt`, `rootCA.key`) and a certificate signed by it (`localhost3000.*`) in `nginx/cert/`. The repository is public, so those private keys are public and must be treated as compromised. The certificates expired in early 2024 and are no longer used, but they remain in the git history:

- never trust them or any certificate signed by that root CA;
- if any machine ever imported the old `rootCA.crt` into a trust store (Windows *Trusted Root Certification Authorities*, macOS keychain, Linux or Firefox store), remove it there now, with the steps above.

## Documentation Links

- Root monorepo guide: [../README.md](../README.md)
- Packages index: [../packages/README.md](../packages/README.md)

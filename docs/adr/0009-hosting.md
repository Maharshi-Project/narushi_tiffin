# ADR 0009: Production Hosting on Cloudflare Pages, an Oracle Cloud VM and Supabase Postgres

- Status: **Proposed**. It becomes Accepted once the owner settles the open decisions at the end.
- Date: 2026-12-10
- Matches the AGENTS.md hosting direction (Cloudflare Pages for the frontend, a container-capable host for Spring Boot, managed PostgreSQL). **AGENTS.md needs no change.** ARCHITECTURE §2 keeps its table and points here.

## Context

ADR 0001 fixed the stack: a static React/Vite PWA, a Spring Boot API and PostgreSQL. ARCHITECTURE §2 says hosting must be chosen in an ADR before deploying. The owner has chosen this setup, using **free tiers only**:

- **Frontend:** **Cloudflare Pages (Free)** serves the static PWA build. A **Pages Function** proxies `/api/*`.
- **Backend:** an Oracle Cloud Infrastructure (OCI) **Always Free Ampere A1 (ARM) VM** running Ubuntu and Docker. It runs the image built from `backend/Dockerfile`, behind **Caddy** for HTTPS. The account stays Always Free and is **not upgraded to Pay As You Go**.
- **Database:** **Supabase used only as managed PostgreSQL.** Spring Boot connects over JDBC and Flyway migrates the schema. The frontend never talks to Supabase (AGENTS.md).

What the app needs from hosting:

- **Same origin.** The browser calls `/api` on the PWA's own origin, with HttpOnly SameSite=Lax cookies and a CSRF token sent in the `X-XSRF-TOKEN` header (ADR 0008). Production needs a reverse proxy on the PWA's origin that forwards `/api/*` to the backend.
- **Backend resources.** It needs about 512 MB to 1 GB of RAM.
- **Order sweep.** It runs every 5 minutes and at startup. On an always-on VM it simply runs on schedule.
- **Data.** Very little: 50–200 customers, a few hundred orders a week, and a UPI QR image of at most 2 MB. The QR upload is a multipart request of up to 3 MB.
- **Users.** In India (Asia/Kolkata). Customers order before a morning deadline, so slow or failed requests in that window hurt the business.
- **Business type.** The app serves **a small paid business**, so every provider's terms on commercial use apply.

All facts below were read on the providers' own pages on **2026-12-10**, unless marked *unverified*.

## Decision (proposed)

```
Browser ──► https://<app-domain>/...       Cloudflare Pages: static PWA (sw.js, manifest, assets, SPA fallback)
        └─► https://<app-domain>/api/...   Pages Function functions/api/[[path]].ts (same origin for the browser)
                       │ fetch()
                       ▼
            https://<api-domain>/api/...   OCI A1 VM (Mumbai): Caddy :443 → 127.0.0.1:8080 → Spring Boot container
                       │ JDBC, TLS
                       ▼
            Supabase Postgres, ap-south-1 (Mumbai), via the Supavisor session pooler on :5432
```

`<app-domain>` can be the free `<project>.pages.dev` or a custom domain. `<api-domain>` must be a real DNS name pointing at the VM, because Caddy needs one to get a certificate.

## 1. Cloudflare Pages (frontend and the `/api` proxy)

Sources: [Functions pricing](https://developers.cloudflare.com/pages/functions/pricing/), [Functions routing](https://developers.cloudflare.com/pages/functions/routing/), [Workers limits](https://developers.cloudflare.com/workers/platform/limits/), [Workers pricing](https://developers.cloudflare.com/workers/platform/pricing/), [serving Pages](https://developers.cloudflare.com/pages/configuration/serving-pages/), [`_headers`](https://developers.cloudflare.com/pages/configuration/headers/) and [Pages limits](https://developers.cloudflare.com/pages/platform/limits/), all read 2026-12-10.

### Free-tier limits that apply

| Item | Free limit | What it means here |
|---|---|---|
| Static assets | "free and unlimited". Requests that don't invoke a Function don't count | The PWA shell, `assets/*`, icons and `sw.js` cost nothing |
| Function requests | **100,000 a day**, shared with any Workers on the account. Resets at 00:00 UTC (05:30 IST) | Only `/api/*` invokes the Function (`_routes.json` below) |
| CPU per request | **10 ms**. Time spent waiting on `fetch()` "doesn't count" | A pass-through proxy uses well under 1 ms of CPU; waiting on the VM is free |
| Subrequests | 50 per invocation | One `fetch()` per request |
| Request body size | Set by the zone's Cloudflare plan: **100 MB** on Free. Larger bodies get a 413 | The 3 MB QR upload fits easily |
| Wall time | No fixed limit on a subrequest while the client stays connected | A slow backend response is not cut off by Pages |
| Builds | 500 a month, 1 at a time; 20,000 files; 25 MiB per file | Ample |
| If the daily quota runs out | **`/api` fails until 00:00 UTC.** Workers Paid ($5/month, 10 M requests) removes the limit | See the estimate below |

**Load estimate (unmeasured):** about 5,000–20,000 `/api` requests a day. It assumes 200 customers' sessions, plus admin screens polling every 60 s (`refetchInterval: 60_000` for orders and notifications), plus the uptime check, which adds about 288 a day at 5-minute intervals. That is well under 100,000. Watch **Workers & Pages → Usage** in the first weeks.

### Same-origin `/api` (ADR 0008)

- **Function file:** `frontend/functions/api/[[path]].ts`. Double brackets catch `/api/…` at any depth, and the Pages project's root directory is `frontend`.
- **`frontend/public/_routes.json`:** Vite copies it into `dist/`. It limits Functions to `/api/*`, so every other path is served as a free static asset:
  ```json
  { "version": 1, "include": ["/api/*"], "exclude": [] }
  ```
- **Function behaviour.** The code is written at deploy time; this is only a sketch.
  ```ts
  // functions/api/[[path]].ts (sketch only)
  export const onRequest: PagesFunction<{ API_ORIGIN: string; PROXY_SHARED_SECRET?: string }> = ({ request, env }) => {
    const url = new URL(request.url);
    const upstream = new Request(env.API_ORIGIN + url.pathname + url.search, request); // copies method, headers, body
    upstream.headers.set('X-Forwarded-Host', url.host);
    upstream.headers.set('X-Forwarded-Proto', 'https');
    if (env.PROXY_SHARED_SECRET) upstream.headers.set('X-Proxy-Secret', env.PROXY_SHARED_SECRET);
    return fetch(upstream, { redirect: 'manual' }); // return the upstream Response as-is
  };
  ```
- **Request headers pass through.** `new Request(url, request)` copies the method, every header and the streamed body. So `Cookie` (`nt_access`, `nt_refresh`, `XSRF-TOKEN`), `X-XSRF-TOKEN`, `Content-Type` (including the multipart boundary) and the 3 MB multipart body reach Spring unchanged. `fetch` sets the `Host` header to the API domain, which is what Caddy expects.
- **Multiple `Set-Cookie` headers pass through** because the Function **returns the upstream `Response` object itself**, or a `new Response(res.body, res)` built from it. Its `Headers` keep each `Set-Cookie` separate.
  - Do **not** rebuild headers through a plain object, such as `Object.fromEntries(res.headers)`. That collapses repeated headers, and login would set only one of the three cookies.
  - If the Function must change response headers, read the cookies with `res.headers.getSetCookie()` and `append` each one.
- **Cookie scope:** the backend sends cookies without a `Domain` attribute, so the browser stores them for `<app-domain>`. Every later `/api` call is first-party, and no CORS is needed.
- **No redirect following:** `redirect: 'manual'` makes any redirect from the backend reach the browser unchanged, instead of being followed inside the Function.
- **`_headers` don't apply to Functions.** `_headers` rules "are not applied to responses generated by Pages Functions". `/api` responses keep Spring's headers, including Spring Security's `Cache-Control: no-cache, no-store` and the QR endpoint's `no-cache, private`. Pages does not cache Function responses unless the code uses the Cache API.

### SPA fallback

Verified: "If Pages cannot find a static asset or a custom `404.html` for a request, it falls back to the root `index.html`." Also: "A top-level `404.html` disables the fallback."

- **Keep the fallback working:** never add a `404.html` to `frontend/public/` or `dist/`. With no `404.html`, deep links such as `/admin/orders` load the app.
- **`/api/*` never falls back,** because `_routes.json` sends it to the Function. Unknown API paths get the API's own 404.

### Cache headers for the PWA

Pages already sends ETags and `Cache-Control: public, max-age=0, must-revalidate` for static assets. An explicit `frontend/public/_headers` file states the intent and makes hashed assets immutable:

```
/sw.js
  Cache-Control: no-cache

/registerSW.js
  Cache-Control: no-cache

/manifest.webmanifest
  Cache-Control: no-cache
  Content-Type: application/manifest+json

/assets/*
  Cache-Control: public, max-age=31536000, immutable
```

- **`no-cache`** means the browser always revalidates with the ETag, so a new deploy reaches installed PWAs.
- **Hashed files:** the Workbox runtime file `workbox-<hash>.js` is already hashed.
- **Format:** a URL line followed by indented `Name: value` lines. The limit is 100 rules.
- **Don't let rules overlap on `Cache-Control`.** Matching rules are combined, and repeated headers are joined with commas.

### Optional: lock the API to Cloudflare traffic

`<api-domain>` is publicly reachable. Cookies are never sent to it, because they belong to `<app-domain>`, so the lock only reduces noise and abuse. To add it:

1. Generate a long random value (`openssl rand -hex 32`).
2. Store it as an encrypted Pages environment variable named `PROXY_SHARED_SECRET`.
3. Have the Function add it as `X-Proxy-Secret`, as in the sketch above.
4. Check it in Caddy, before `reverse_proxy` and excluding the health check:
   ```
   @noSecret {
       not path /api/health
       not header X-Proxy-Secret {$PROXY_SHARED_SECRET}
   }
   respond @noSecret 403
   ```
   Alternatively, check it in a Spring filter.
5. To rotate the secret, accept both the old and new values for a short time.

## 2. Oracle Cloud Always Free A1 VM (backend)

Sources: [Always Free resources](https://docs.oracle.com/en-us/iaas/Content/FreeTier/freetier_topic-Always_Free_Resources.htm), [Free Tier](https://docs.oracle.com/en-us/iaas/Content/FreeTier/freetier.htm) and [sign-up](https://docs.oracle.com/en-us/iaas/Content/GSG/Tasks/signingup_topic-Sign_Up_for_Free_Oracle_Cloud_Promotion.htm), all read 2026-12-10.

**Free only.** The account is **not** upgraded to Pay As You Go. Nothing beyond the Always Free limits is ever billed. The trade-off is that the account stays exposed to idle reclamation and to "out of host capacity" errors. This section explains how to watch for both and recover.

- **A1 limits:**
  - "1,500 OCPU hours and 9,000 GB hours per month … equivalent to **2 OCPUs and 12 GB of memory**", as one or two instances. Older blog posts quote 4 OCPU / 24 GB; that is **no longer current**.
  - Other Always Free resources: 200 GB of block storage (the boot volume defaults to 50 GB), **five volume backups**, 10 TB of outbound data a month, and 20 GB of Object Storage with 50,000 API requests a month.
- **The VM:** **1 OCPU / 3 GB** (`VM.Standard.A1.Flex`); see the measurement under idle reclamation. It can be resized later (stop, edit shape, start).
  - Run the container with `--memory=1536m`. With the Dockerfile's `-XX:MaxRAMPercentage=75`, that gives about 1.1 GB of heap.
- **Credit card:** "most users need a mobile phone number and a credit card". Oracle may place a temporary verification hold. "Your credit card will not be charged unless you upgrade your account." Debit cards with a major card logo that need no PIN are accepted.
  - The Free Trial adds $300 of credits for up to 30 days. **Create only Always Free shapes during the trial,** and keep A1 within 2 OCPU / 12 GB. Otherwise A1 instances are disabled at trial end and deleted 30 days later.
  - Paid resources created with trial credits are reclaimed when the trial ends.
- **Home region:** "You can't change this after signing up", and Always Free compute must be in the home region.
  - **Choose India West (Mumbai)**, the same city as Supabase's `ap-south-1`. Hyderabad exists, but Supabase has no Hyderabad region.
  - *Whether A1 capacity is currently available in Mumbai could not be verified.*
- **Capacity:** "out of host capacity" means "a temporary lack of Always Free shapes in your home region". Retry later, or try a smaller shape such as 1 OCPU / 4 GB. Upgrading is not an option under this decision.

### Idle reclamation: watching for it

- **The rule:** Oracle "may reclaim" an Always Free instance when, over 7 days, **all** of these hold: CPU p95 below 20 %, network below 20 %, and (A1 only) memory below 20 %.
- **This app's position:** it idles well below 20 % on CPU and network, so **memory is the only metric keeping it out of "idle"**.
  - **Measured 2026-12-11:** the production image (`SPRING_PROFILES_ACTIVE=prod`, arm64) uses about **390 MB** idle after start-up. The whole VM (Ubuntu, Docker, Caddy, the API) should use roughly 0.7–0.9 GB; this part is an estimate.
  - 20 % of 6 GB is 1.2 GB, which this app would **not** reach, so a 6 GB VM would look idle. 20 % of 3 GB is 0.6 GB, which it clears, with room left to build the image on the VM (Maven needs about 1–1.5 GB while building). Hence **3 GB**.
  - Do **not** run artificial CPU or memory load to dodge the policy.
- **Measure it in week one.** In the OCI Console, open **Compute → Instances → the instance → Metrics** and look at the memory-utilisation and CPU-utilisation charts. The Oracle Cloud Agent's compute monitoring plugin must be enabled; it is the platform-image default (*unverified*).
  - If memory sits below 20 %, expect a warning, and either accept the recovery plan below or move to a smaller shape (1 OCPU / 2 GB, building the image elsewhere) where the same use is above 20 %.
- **Warning emails:**
  - Oracle's docs don't describe the notice. *Unverified.* Users report an email after 7 idle days that names a stop date about a week later. They also report that a reclaimed instance is **stopped**, and can be started again if the shape has capacity.
  - Make sure the tenancy administrator's email (the sign-up email) is the business email and is read. Add a mail filter that flags messages from Oracle Cloud mentioning "idle", "reclaim" or "Always Free".
  - Check **Console → Announcements** monthly. *Whether reclamation notices also appear there is unverified.*
  - **Uptime monitoring (§5) is the backstop:** a stopped VM fails the health check within 5 minutes.

### Idle reclamation: what to do

The database lives in Supabase, not on the VM. **Reclamation cannot lose order or billing data.** At worst it loses the VM's setup, and the setup is in the repository and this ADR.

1. **If a warning email arrives,** note the stop date. Plan a maintenance window outside ordering hours, and tell the admin the app may be briefly down.
2. **If the instance was stopped:** OCI Console → Instances → **Start**.
   - If it fails with "out of host capacity", retry over the following hours. Ordering stops while the API is down.
   - After it starts, check `https://<api-domain>/api/health`. The container restarts by itself through `--restart unless-stopped`, and Caddy is a systemd service.
3. **If the instance was deleted or won't start, recreate it:**
   1. Create a new A1 instance in the same VCN and subnet (1 OCPU / 3 GB, Ubuntu, the same SSH key). If you made a **boot-volume backup** (step 12 of the checklist), create the instance from it; this skips steps ii–iv.
   2. Install Docker and Caddy, and re-apply the iptables rules for 80 and 443.
   3. Restore `/opt/narushi/api.env` from the owner's password manager (§6) and `/etc/caddy/Caddyfile` from this ADR.
   4. `git clone`, `docker build`, then `docker run` (§2).
   5. If the public IP changed, update the `A` record for `<api-domain>` and wait for DNS to update.
   6. Check `/api/health`, then a login through `<app-domain>`.
4. **Restore the database only if it is damaged.** The procedure is in §4. Recreating the VM does not require a database restore.

Practise step 3 once at setup time with a throwaway instance or a dry run of the commands. The owner should not be doing it for the first time during an outage.

### Networking, HTTPS and the container

- **Networking:**
  - VCNs support both IPv4 and IPv6, but IPv6 must be enabled on the VCN, subnet and VNIC. It is **not needed**, because Supabase's pooler is IPv4-only, and IPv4 egress works by default.
  - Outbound port 25 (email) is blocked, which this app doesn't need.
  - Whether the ephemeral public IP survives every stop/start is *unverified*. Check the `A` record after any stop.
- **Firewalls:** there are two layers, and both must allow 80 and 443.
  - **The VCN security list** (or a Network Security Group) needs ingress rules for TCP 80 and 443 from `0.0.0.0/0`. Restrict TCP 22 to the owner's IP address if practical.
  - **Ubuntu's own iptables.** OCI's Ubuntu platform images ship restrictive iptables rules, not UFW (Oracle developer blog; community reports). Insert ACCEPT rules *before* the image's final REJECT rule, then persist them:
    ```
    sudo iptables -I INPUT 6 -m state --state NEW -p tcp --dport 80  -j ACCEPT
    sudo iptables -I INPUT 6 -m state --state NEW -p tcp --dport 443 -j ACCEPT
    sudo netfilter-persistent save
    ```
    Check the rule position with `sudo iptables -L INPUT --line-numbers` first; the REJECT line number varies by image. The official steps are in My Oracle Support Doc ID 2988795.1, which I could not read.
- **HTTPS:** **Caddy** on the VM, installed from Caddy's apt repository as a systemd service. Caddy gets and renews certificates automatically when "the domain's DNS A/AAAA records … resolve to the server" and "ports 80 and 443 [are] reachable" ([Caddy](https://caddyserver.com/docs/automatic-https)). It uses Let's Encrypt, with ZeroSSL as fallback. `/etc/caddy/Caddyfile`:
  ```
  <api-domain> {
      encode gzip
      handle /api/* {
          # optional shared-secret check from §1 goes here
          reverse_proxy 127.0.0.1:8080
      }
      handle {
          respond 404
      }
  }
  ```
  Only `/api/*` is published. `/swagger-ui*`, `/v3/api-docs` and `/actuator/*` (public in `SecurityConfig` today) stay unreachable from the internet.
- **arm64 image:** `backend/Dockerfile` uses `eclipse-temurin:21-jdk` (build stage) and `eclipse-temurin:21-jre` (runtime). Docker Hub's tag metadata, read 2026-12-10, lists **`linux/arm64` (v8)** for both tags, so the Dockerfile builds unchanged on the VM.
  - Simplest for the MVP: `git pull && docker build -t narushi-api:<git-sha> ./backend` on the VM itself.
- **Running the container:** Docker's `--restart unless-stopped` plus `systemctl enable docker` brings it back after reboots. Logs use the json-file driver with rotation:
  ```
  docker run -d --name narushi-api --restart unless-stopped \
    --env-file /opt/narushi/api.env \
    -p 127.0.0.1:8080:8080 \
    --memory 1536m \
    --log-driver json-file --log-opt max-size=10m --log-opt max-file=5 \
    narushi-api:<git-sha>
  ```
  - **The port binding:** `-p 127.0.0.1:8080:8080` makes the API reachable only through Caddy.
  - **The env file:** `/opt/narushi/api.env` is owned by root and has mode `600`.
  - **Deploys:** build the new tag, `docker stop` and `docker rm` the old container, then run the new one. Flyway migrates at startup. Expect a short outage during the restart, so deploy outside ordering hours.
- **Host hygiene:**
  - SSH keys only.
  - `unattended-upgrades` for security patches.
  - Reboot monthly, outside ordering hours.

## 3. Supabase (PostgreSQL only)

Sources: [pricing](https://supabase.com/pricing), [pausing](https://supabase.com/docs/guides/platform/free-project-pausing), [connecting](https://supabase.com/docs/guides/database/connecting-to-postgres), [compute](https://supabase.com/docs/guides/platform/compute-and-disk), [backups](https://supabase.com/docs/guides/platform/backups), [securing the API](https://supabase.com/docs/guides/api/securing-your-api) and [regions](https://supabase.com/docs/guides/platform/regions), all read 2026-12-10.

### Blocker: turn off the Data API before the first migration

Supabase gives new tables in `public` the `select, insert, update, delete, truncate, references, trigger` privileges for `anon` and `authenticated`. Supabase warns: "These grants make new objects reachable through the Data API, even when you don't intend to expose them."

- **Why this matters here:** Flyway creates all of the app's tables in `public`, and they have **no row-level security**. Anyone holding the project's public anon key could read and change customers, orders, bills and password hashes through `https://<ref>.supabase.co/rest/v1/…`, without going through Spring Boot.
- **Required, in the Supabase dashboard:**
  1. Turn **Enable Data API off**. "With the Data API disabled, none of the auto-generated REST endpoints respond, regardless of grants or RLS."
  2. Turn **Automatically expose new tables** off.
  3. As a second safeguard, run this once in the SQL editor. It cannot be a Flyway migration, because `anon` and `authenticated` don't exist in local or Testcontainers PostgreSQL.
     ```sql
     revoke all on all tables    in schema public from anon, authenticated;
     revoke all on all sequences in schema public from anon, authenticated;
     revoke all on all functions in schema public from anon, authenticated;
     alter default privileges for role postgres in schema public revoke all on tables    from anon, authenticated;
     alter default privileges for role postgres in schema public revoke all on sequences from anon, authenticated;
     alter default privileges for role postgres in schema public revoke all on functions from anon, authenticated;
     ```
     The pooler user `postgres.<project-ref>` logs in as the `postgres` role, so `for role postgres` covers every table Flyway creates. Source: Supabase, "Securing your API", read 2026-12-10.
  4. **Check after the first deploy** (Flyway has created the tables). Run this in the SQL editor; it must return **no rows**:
     ```sql
     select grantee, table_name, privilege_type
     from information_schema.role_table_grants
     where table_schema = 'public' and grantee in ('anon', 'authenticated');
     ```
     If rows come back, run the three `revoke all on all …` lines again and recheck.
  5. Never put Supabase keys in the frontend or the backend. The backend uses only the database password.

### Free tier facts

- **Pausing:** a Free project is paused after "a 7-day period" of low activity. "Typically a few user requests to the database each day … is enough" to prevent it. Owners get a warning email about a week before. A paused project is restored from the dashboard for "up to 1 year after it was paused", and nothing is served while it is paused.
  - **This app will not be paused.** The always-on VM runs the order sweep every 5 minutes, and the uptime check calls `/api/health`, which runs `SELECT 1`.
- **Size:** 500 MB of database per project, and up to 2 active free projects. Five years of this app's data plus the QR image should stay well under that (estimate). Watch the size in the dashboard; what happens at the limit is *unverified*.
- **Backups:** **none on Free.** Supabase tells Free users to "regularly export their data using the Supabase CLI `db dump`". Point-in-time recovery (PITR) is a Pro add-on at about $100/month for 7 days. Pro ($25/month) adds daily backups kept 7 days.
- **Compute:** Nano, up to 0.5 GB RAM and a shared CPU. It allows **60 direct connections**, **200 pooler clients** and a **default pool size of 15**.
- **Region:** **`ap-south-1` (South Asia, Mumbai).** "The region can't be changed after a project is created."

### How Spring Boot connects

| Option | Host and port | IP | Prepared statements | Use? |
|---|---|---|---|---|
| Direct | `db.<ref>.supabase.co:5432` | **IPv6 only** on Free (IPv4 is a Pro add-on) | Yes | Only if IPv6 is enabled on the OCI VCN. More setup for little gain |
| **Supavisor session mode** | `<pooler-host>:5432`, user `postgres.<ref>` | IPv4 | Yes | **Recommended** |
| Supavisor transaction mode | `<pooler-host>:6543` | IPv4 | **No**: "doesn't support prepared statements in transaction mode" | Not recommended |

**Why not transaction mode.** In transaction mode, each transaction may run on a different server connection.

- PgJDBC switches to named server-side prepared statements after a statement is used 5 times (`prepareThreshold=5`). Hibernate reuses statements heavily, so the driver would hit "prepared statement … does not exist" errors unless `prepareThreshold=0` is set.
- Anything that assumes one session for the whole connection also breaks: session `SET` commands, session-level advisory locks, and temporary tables. Flyway's migration lock depends on this kind of session state.
- A single long-running JVM with a small pool gains nothing from transaction mode. **Use session mode.**

JDBC URL shapes. Copy the pooler host from the Supabase **Connect** dialog, because its index (`aws-0`, `aws-1` and so on) cannot be derived from the region.

```
# Recommended: session pooler
DB_URL=jdbc:postgresql://aws-<n>-ap-south-1.pooler.supabase.com:5432/postgres?sslmode=require
DB_USERNAME=postgres.<project-ref>

# Not recommended: transaction pooler (only with prepared statements off)
DB_URL=jdbc:postgresql://aws-<n>-ap-south-1.pooler.supabase.com:6543/postgres?sslmode=require&prepareThreshold=0

# Direct (IPv6 only on Free)
DB_URL=jdbc:postgresql://db.<project-ref>.supabase.co:5432/postgres?sslmode=require
DB_USERNAME=postgres
```

- **TLS:** `sslmode=require` encrypts the connection but does not verify the server certificate. For `verify-full`, download Supabase's CA certificate and add `sslrootcert=`.
- **Connection pool:** with the session pooler, each Hikari connection holds one of the **15 pooled server connections** for as long as it is open.
  - Set **`maximumPoolSize=5`** (and `minimumIdle=2`) through `SPRING_DATASOURCE_HIKARI_MAXIMUM_POOL_SIZE` and `SPRING_DATASOURCE_HIKARI_MINIMUM_IDLE`. That leaves room for the nightly `pg_dump`, the Supabase dashboard and a second container during a deploy.
  - Five connections are plenty for a few hundred orders a week.

## 4. Backups

Supabase Free has no backups, so the project makes its own. They must be stored away from both Supabase and the VM.

- **Nightly job:** a **GitHub Actions workflow** in a private repository.
  - Scheduled workflows are not auto-disabled after 60 days of inactivity in private repositories ([GitHub](https://docs.github.com/en/actions/reference/workflows-and-actions/events-that-trigger-workflows)).
  - Schedule it for `cron: '0 21 * * *'` (02:30 IST). Runs can be delayed or dropped under load, so failure emails must be on.
- **Steps:**
  1. `pg_dump --format=custom --no-owner --no-privileges` through the session pooler (IPv4, which GitHub runners have). Use a `postgresql-client` whose major version matches the server version shown in Supabase settings, for example by running the dump in a `postgres:<major>` container.
  2. Encrypt with **`age`**, using a public recipient key stored as a secret. The private key is kept offline by the owner.
  3. Upload to **OCI Object Storage**: 20 GB and 50,000 requests a month are Always Free, which is ample for dumps of a few MB. Use a private bucket, its S3-compatible endpoint with a customer secret key, and a retention or lifecycle rule (for example 30 dailies and 12 monthlies). Cloudflare R2's free tier (10 GB-month, no egress fees) works equally well.
- **Not on the VM:** a cron job on the VM would stop if the VM is reclaimed, so the Actions job is used instead.
- **Off-Oracle copy:** once a month, download the latest dump to the owner's own storage. Otherwise, if the Oracle account is lost, the backups go with it.
- **Monthly restore test:**
  1. Restore into the local `docker compose` PostgreSQL with `pg_restore --no-owner`.
  2. Start the backend against it; Flyway validates the schema.
  3. Open the admin dashboard and one weekly bill.
  4. Record the date.
- **Before every release with a migration:** run a manual dump, using `workflow_dispatch` on the same workflow.
- **Restoring production after damage:**
  1. Stop the container.
  2. Restore the latest good dump into the Supabase project, or a new one, with `pg_restore --clean --if-exists --no-owner`.
  3. Re-apply the Data API settings and the `revoke` SQL (§3).
  4. Update `DB_URL` if the project changed.
  5. Start the container.
- **VM boot volume:** after the VM is set up, take one manual **boot-volume backup**; five are Always Free. A reclaimed or broken VM can then be recreated from it (§2).

## 5. Monitoring and logs

- **Uptime:** **UptimeRobot Free** gives 50 monitors at a 5-min interval. Its pricing page says Free is "Good for personal and commercial projects" ([UptimeRobot](https://uptimerobot.com/pricing/)).
  - **What to monitor:** a keyword check for `"UP"` on **`https://<app-domain>/api/health`**. That tests Pages, the Function, Caddy, the container and the database (`SELECT 1`) in one check. A second monitor on `https://<api-domain>/api/health` separates Cloudflare problems from VM problems; it is exempt from the shared-secret check.
  - **Cost:** the first monitor uses about 288 of the daily 100,000 Function requests.
  - **Reclamation backstop:** a stopped VM shows up within 5 minutes.
  - **Supabase activity:** Supabase counts requests "through a connected app" as activity, and no page I read forbids this. In any case, the 5-min order sweep keeps the database active.
- **Logs:**
  - `docker logs narushi-api`, rotated at 10 MB × 5 files by the `docker run` options above.
  - `journalctl -u caddy`.
  - Pages Function errors in the Cloudflare dashboard (real-time logs).
- **Host metrics:** OCI instance metrics, especially memory against the 20 % idle threshold (§2). Free alarm quotas are *unverified*.
- **Quotas:** Cloudflare **Workers & Pages → Usage** (requests a day) and Supabase **Usage** (database size, 5 GB egress a month).
- **Email:** the Oracle reclamation-warning mail filter (§2).

## 6. Configuration (names only, no values)

| Where | Variables |
|---|---|
| VM `/opt/narushi/api.env` (mode 600) | `DB_URL`, `DB_USERNAME`, `DB_PASSWORD`, `JWT_SECRET` (at least 32 random bytes: `openssl rand -base64 48`), `COOKIE_SECURE=true`, `PORT=8080`, `SPRING_DATASOURCE_HIKARI_MAXIMUM_POOL_SIZE=5`, `SPRING_DATASOURCE_HIKARI_MINIMUM_IDLE=2` |
| VM, first start only | `ADMIN_BOOTSTRAP_MOBILE`, `ADMIN_BOOTSTRAP_PASSWORD`, `ADMIN_BOOTSTRAP_NAME`. The admin is created only while no admin exists (ADR 0006). **Remove these lines after the first successful start**, and change the password at first login. |
| Cloudflare Pages environment (production) | `API_ORIGIN` (`https://<api-domain>`). If the shared secret is used: `PROXY_SHARED_SECRET`, encrypted. |
| VM, Caddy (only if the shared secret is used) | `PROXY_SHARED_SECRET`, through a systemd drop-in `Environment=` or `EnvironmentFile=` for `caddy.service` |
| GitHub Actions secrets (backups) | `BACKUP_DATABASE_URL`, `BACKUP_AGE_RECIPIENT`, `OCI_S3_ENDPOINT`, `OCI_S3_ACCESS_KEY_ID`, `OCI_S3_SECRET_ACCESS_KEY`, `OCI_BUCKET` |

`backend/src/main/resources/application.yml` reads no other environment variables. The local profile's development secrets must never be used in production (`SPRING_PROFILES_ACTIVE` stays unset). Keep a copy of `api.env` and the Caddyfile in the owner's password manager for rebuilding the VM. `.env.example` keeps placeholders only.

## 7. Setup checklist (the owner does these steps)

1. **Domain.** Decide the names:
   - `<api-domain>` is **required**, for example `api.example.in`. Caddy needs it for HTTPS.
   - `<app-domain>` can be the free `<project>.pages.dev` or a custom name, for example `order.example.in`.

   Choose the app domain before customers install the PWA: the installed app and its login cookies belong to that origin, so changing it later logs everyone out.

   Putting the domain's DNS on Cloudflare (free) makes the Pages custom domain a one-click setup.
2. **Supabase:**
   1. Create an account and a Free project in **South Asia (Mumbai) `ap-south-1`**.
   2. Store the database password in a password manager.
   3. **Immediately, before any deploy, turn off "Enable Data API" and "Automatically expose new tables"**, then run the `revoke` SQL in §3.
   4. Copy the **session pooler** connection details from **Connect**.
3. **Oracle Cloud:**
   1. Sign up with the business email, a mobile number and a credit card (or a debit card with a card logo and no PIN). A small temporary hold may appear.
   2. Choose home region **India West (Mumbai)**. This is permanent.
   3. **Do not upgrade** to Pay As You Go.
   4. During the 30-day trial, create only Always Free shapes.
   5. Set up the mail filter for idle and reclamation notices (§2).
4. **The VM:**
   1. Create a VCN with the wizard (public subnet).
   2. Create a `VM.Standard.A1.Flex` instance: **1 OCPU, 3 GB**, Canonical Ubuntu (latest LTS, aarch64), your SSH public key, and a public IPv4 address. If you see "out of host capacity", retry later.
   3. Add security-list ingress rules for TCP 80 and 443 from anywhere, and TCP 22 from your IP address if possible.
   4. SSH in. Run `apt update && apt upgrade`. Install Docker (Docker's apt repository), Caddy (Caddy's apt repository) and `unattended-upgrades`.
   5. Add the iptables rules for 80 and 443 and run `netfilter-persistent save` (§2).
5. **DNS:** `A  <api-domain> → <VM public IPv4>`. If this domain's DNS is on Cloudflare, set the record to **DNS only** (grey cloud), so Caddy terminates TLS itself and gets its certificate. Proxying through Cloudflare there would need extra TLS settings this ADR doesn't cover.
6. **Backend:**
   1. Clone the repository on the VM.
   2. Run `docker build -t narushi-api:<git-sha> ./backend`.
   3. Write `/opt/narushi/api.env` (§6), including the bootstrap admin lines.
   4. Start the container with the `docker run` command in §2.
   5. Write the Caddyfile (§2) and run `systemctl reload caddy`.
   6. Check `curl https://<api-domain>/api/health` returns `"status":"UP"`.
   7. Remove the `ADMIN_BOOTSTRAP_*` lines from the env file and recreate the container.
   8. Save `api.env` and the Caddyfile in the password manager.
7. **Cloudflare Pages:**
   1. Create a free Cloudflare account and a Pages project connected to the Git repository. Root directory `frontend`, build command `npm run build`, output directory `dist`.
   2. Set the production environment variable `API_ORIGIN`, plus `PROXY_SHARED_SECRET` (encrypted) if used.
   3. Add the custom domain if one was chosen.
   4. At deploy time, the developers add `frontend/functions/api/[[path]].ts`, `frontend/public/_routes.json` and `frontend/public/_headers` (§1). There must be **no `404.html`**.
8. **Verify on a preview deployment, then in production:**
   - Login stores all three cookies (`nt_access`, `nt_refresh`, `XSRF-TOKEN`) for the app domain.
   - Placing an order (a POST carrying `X-XSRF-TOKEN`) succeeds.
   - The 3 MB QR upload succeeds, and the QR downloads intact.
   - Reloading a deep link such as `/admin/orders` serves the app.
   - `/api/does-not-exist` returns the API's 404, not `index.html`.
   - After a redeploy, the installed PWA picks up the new service worker.
9. **Backups:**
   1. Generate an `age` key pair and keep the private key offline.
   2. Create a private OCI Object Storage bucket and a customer secret key.
   3. Add the GitHub secrets (§6) and the nightly workflow.
   4. Run it once by hand and do the first restore test.
10. **Monitoring:** create the two UptimeRobot monitors (§5), with alerts to the business email.
11. **First week:** check OCI memory utilisation against the 20 % threshold, and Cloudflare Function requests a day against 100,000.
12. **Rebuild readiness:** take a boot-volume backup of the configured VM, and walk through the recreate steps in §2 once.
13. **When this ADR is accepted:** mark it Accepted. AGENTS.md needs no change, and ARCHITECTURE §2 already points here.

## Alternatives considered

The research was done on 2026-12-10, before the owner chose. Full figures are on each provider's pricing page.

### Frontend

- **Vercel. Rejected: its free Hobby plan forbids commercial use.**
  - Vercel's Terms of Service (§4) say: "You shall only use the Services under a Hobby plan for your personal or non-commercial use." ([terms](https://vercel.com/legal/terms)) A paid tiffin business that shows a UPI QR is commercial.
  - Hobby also lets Vercel "disable or remove any Project … with or without notice" and "use Your Content to train our artificial intelligence".
  - A Hobby team that goes over a quota (for example 1 M CDN requests a month) waits 30 days and doesn't resume on its own.
  - Commercial use needs **Pro at $20 per Developer seat per month**, which conflicts with the free-only budget.
  - Vercel's external rewrites would otherwise have worked: `/api/:path*` to the API domain, a 120 s proxy timeout, and `x-forwarded-*` headers added. The request-body limit for rewrites is unverified.
- **Serving the PWA from Caddy on the VM.**
  - Free, and same origin with no proxy at all.
  - But there is no CDN, and it adds static traffic, TLS and deploy work to the one VM. If the VM is reclaimed, the whole app goes down, not just the API.
  - Kept as a fallback if the Pages Function quota ever becomes a problem.

### Backend

- **Google Cloud Run (asia-south1):**
  - Free tier of 180k vCPU-s, 360k GiB-s and 2 M requests a month; needs a card.
  - Scales to zero, so a Spring Boot cold start of several seconds is likely during ordering. The `@Scheduled` sweep does not run between requests.
- **Render:**
  - The free web service has 0.1 CPU, spins down after 15 min and takes about a minute to wake.
  - Starter costs $7/month (0.5 CPU / 512 MB, no sleep, Singapore). It is the simplest paid fallback if Oracle ever becomes unworkable.
- **Fly.io:**
  - A $5 monthly allowance with a card; Singapore only (no Mumbai). Machines can suspend and resume in hundreds of milliseconds.
  - Going over $5 bills the whole month.
- **Railway:** $5 of credit a month (Free), which a 512 MB always-on service uses up by itself. Singapore.
- **Koyeb:** the free instance is in Frankfurt or Washington only, and Koyeb says it is "not for production".
- **Northflank sandbox:** about $20 of always-on resources a month with a card. Northflank says it "should not be used for production", and free regions are likely outside Asia (unverified).
- **Azure Container Apps:** the same free grant as Cloud Run. Not pursued.
- **Oracle Pay As You Go upgrade:** rejected by the owner (free only). Reclamation and capacity risk are handled by monitoring and the recovery plan in §2.

### Database

- **Neon:**
  - Free gives 100 CU-hours a month, scales to zero after 5 min, and has a Singapore region but no India region.
  - An always-on JVM with a 5-min sweep would use up the CU-hours.
- **Render Postgres free:** expires after 30 days.
- **Koyeb free Postgres:** 5 compute-hours a month.
- **Aiven Free:** no region choice.
- **Self-hosting PostgreSQL on the OCI VM:**
  - Free, and avoids the Supabase limits.
  - But one VM failure or reclamation would take both the app and the data, and the owner would run Postgres upgrades and backups.

## Consequences

- **Running cost:** **$0/month** on every component while usage stays within the free tiers.
  - Possible paid steps: Workers Paid at $5/month if `/api` ever exceeds 100,000 requests a day, and Supabase Pro at $25/month for managed backups.
- **Always on:** the backend has no cold starts and the order sweep runs on schedule.
- **Exposed to Oracle:** without Pay As You Go, the app is exposed to Oracle's idle reclamation and capacity limits.
  - Order and billing data are safe in Supabase.
  - An outage lasts until the VM is restarted or recreated (§2). This is the main reliability risk of this ADR.
- **Server upkeep:** the owner now runs a server. That means OS updates, Docker, Caddy, iptables and disk space. Deploys are manual until a CI deploy job is added.
- **Four providers:** Cloudflare, Oracle, Supabase and the domain registrar (which may also be Cloudflare).
- **ADR 0008 is satisfied without CORS,** provided the preview checks in step 8 pass.
- **New production code:** the Pages Function in `frontend/functions/` needs a test, at least for multiple `Set-Cookie` headers and the multipart body.
- **Follow-up backend work (not part of this ADR):**
  - Optional: set `server.forward-headers-strategy: framework`.
  - Optional: check the shared secret in Spring instead of Caddy.
  - Consider disabling SpringDoc in production. Caddy already hides it.

## Decisions made (2026-12-11)

1. **No custom domain for the pilot.**
   - The app runs on `<project>.pages.dev`.
   - The API runs on `api.<vm-ip-with-dashes>.sslip.io`, a free wildcard DNS name, so Caddy can get a certificate.
   - Choose a real domain before going wider than the pilot, because moving logs everyone out and moves the installed PWA.
2. **Supabase Free**, with the nightly backup below.
3. **The shared secret is on from launch.** `deploy/Caddyfile` answers only `/api/health` without it.
4. **Backups use GitHub Actions artifacts** (`.github/workflows/backup.yml`): an encrypted `pg_dump` of `public`, kept 30 days.
   - This replaces OCI Object Storage from §4 for now: there is no extra account or key to manage.
   - The dump, encrypt, decrypt and restore round trip was tested locally on PostgreSQL 17.
5. **Production config:**
   - `backend/src/main/resources/application-prod.yml`: forwarded headers trusted, HikariCP pool of 5, Swagger and OpenAPI off. `ProductionProfileTests` checks all three.
   - `deploy/compose.yml` and `deploy/api.env.example`.
   - The Pages Function: `frontend/functions/api/[[path]].ts`, tested in `proxy.test.ts`.
   - The step-by-step guide: `docs/DEPLOYMENT.md`.

## Not verified

- **Cloudflare:**
  - The full Cloudflare terms on commercial use. No restriction appears on the Pages and Workers pages I read.
  - That the 100 MB request-body limit applies identically on `*.pages.dev`. It is documented per zone plan.
- **OCI:**
  - The format, timing and recipient of idle-reclamation warning emails, and whether reclaimed instances are stopped or deleted. These come from user reports only.
  - Whether notices also appear under Console Announcements.
  - Whether the compute monitoring plugin is on by default.
  - Current A1 capacity in Mumbai.
  - Whether the ephemeral public IP survives stop/start.
  - The exact iptables rule position on current Ubuntu images.
  - Free alarm quotas.
  - The whole-VM memory use (the API's own ~390 MB was measured; the OS, Docker and Caddy share is estimated).
- **Supabase:** behaviour at the 500 MB limit, and the server's Postgres major version.

# Deployment guide

How to put Narushi Tiffin online, step by step. The reasons for each choice are in [ADR 0009](adr/0009-hosting.md).

| Part | Where | Address |
|---|---|---|
| App (PWA) | Cloudflare Pages, free | `https://<project>.pages.dev` |
| `/api` | A Pages Function passes it to the VM (`frontend/functions/api/[[path]].ts`) | same address, `/api/...` |
| API | Oracle Cloud Always Free ARM VM, Docker, Caddy for HTTPS | `https://api.<vm-ip-with-dashes>.sslip.io` |
| Database | Supabase Free, Mumbai, session pooler | `aws-1-ap-south-1.pooler.supabase.com:5432` |

There is no custom domain yet. `sslip.io` is a free DNS service: `api.203-0-113-7.sslip.io` points at `203.0.113.7`, so Caddy can get a certificate for it. Moving to a real domain later logs everyone out and means re-installing the app, so do it before inviting more than the pilot group.

Do the parts in order. Keep every password and secret in a password manager. Never paste them into chat, issues or commits.

Placeholders used below:

- `<VM_IP>`: the VM's public IP, e.g. `203.0.113.7`.
- `<API_HOST>`: `api.` + the IP with dashes + `.sslip.io`, e.g. `api.203-0-113-7.sslip.io`.
- `<PROXY_SECRET>`: a random value shared by Cloudflare and Caddy.
- `<PROJECT>`: your Cloudflare Pages project name.

---

## 1. Supabase: lock the database before anything connects

In the Supabase dashboard of the project:

1. **Integrations → Data API → Overview:** turn **Enable Data API** off.
2. **Integrations → Data API → Settings:** turn **Automatically expose new tables** off. If the setting is hidden because the Data API is off, it doesn't matter. Step 1 already stops all REST access.
3. **SQL Editor:** run the SQL in ADR 0009 §3 ("Required, in the Supabase dashboard", step 3) once.
4. **Database → Connect → Session pooler:** note the user (`postgres.<project-ref>`) and the password. If you lost the password, reset it on **Database → Settings**.

Why this matters: the app's tables have no row-level security. With the Data API on, anyone holding the public anon key could read customers, orders and bills straight from Supabase.

## 2. Oracle Cloud: create the VM

Choose **India West (Mumbai)** as the home region if you are still signing up. It can't be changed later.

1. **Compute → Instances → Create instance**.
   - Name: `narushi-api`.
   - **Image:** Canonical Ubuntu 24.04. Pick the build for the Ampere/aarch64 shape.
   - **Shape:** Ampere, `VM.Standard.A1.Flex`, **1 OCPU, 3 GB memory**. This is within Always Free.
     - Not bigger: Oracle may reclaim a free VM whose CPU, network and memory all stay under 20% for 7 days. The API uses about 0.4 GB, so on 3 GB memory stays above 20%; on 6 GB it would not. See ADR 0009 §2.
   - **Networking:** create a new virtual cloud network with a public subnet, and assign a public IPv4 address.
   - **SSH keys:** upload your public key (`~/.ssh/id_ed25519.pub`; make one with `ssh-keygen -t ed25519` if needed).
   - Boot volume: the default size is fine.
   - If it says **Out of capacity**, try another availability domain or try again later. Free ARM capacity comes and goes.
2. Write down the instance's **public IP**. That is `<VM_IP>`, and `<API_HOST>` follows from it. Check that `dig +short <API_HOST>` on your laptop prints `<VM_IP>`.
3. **Open ports 80 and 443 in Oracle's firewall:** Networking → Virtual cloud networks → your VCN → Security Lists → Default Security List → **Add Ingress Rules**.
   - Source `0.0.0.0/0`, TCP, destination port `80`.
   - The same again for port `443`.
   - Leave port 22 as it is, or limit it to your own IP.

## 3. On the VM: firewall, Docker and Caddy

```bash
ssh ubuntu@<VM_IP>
```

**Ubuntu's own firewall.** Oracle's Ubuntu image has iptables rules that end in a REJECT. Add ports 80 and 443 above that line:

```bash
sudo iptables -L INPUT --line-numbers      # note the number N of the REJECT line
sudo iptables -I INPUT N -m state --state NEW -p tcp --dport 80  -j ACCEPT
sudo iptables -I INPUT N -m state --state NEW -p tcp --dport 443 -j ACCEPT
sudo netfilter-persistent save
```

**Swap file**, so building the image on a 3 GB VM can't run out of memory:

```bash
sudo fallocate -l 2G /swapfile && sudo chmod 600 /swapfile
sudo mkswap /swapfile && sudo swapon /swapfile
echo '/swapfile none swap sw 0 0' | sudo tee -a /etc/fstab
```

**Docker:**

```bash
curl -fsSL https://get.docker.com | sudo sh
sudo usermod -aG docker ubuntu
exit    # log out and back in so the group applies
```

**Caddy** (the HTTPS front door), from Caddy's official apt repository:

```bash
sudo apt install -y debian-keyring debian-archive-keyring apt-transport-https curl
curl -1sLf 'https://dl.cloudsmith.io/public/caddy/stable/gpg.key' | sudo gpg --dearmor -o /usr/share/keyrings/caddy-stable-archive-keyring.gpg
curl -1sLf 'https://dl.cloudsmith.io/public/caddy/stable/debian.deb.txt' | sudo tee /etc/apt/sources.list.d/caddy-stable.list
sudo apt update && sudo apt install -y caddy
```

## 4. On the VM: get the code and start the API

**Get the code.** The repository is private, so give the VM a read-only deploy key:

```bash
ssh-keygen -t ed25519 -f ~/.ssh/github_deploy -N ""
cat ~/.ssh/github_deploy.pub
```

On GitHub: repository → Settings → Deploy keys → **Add deploy key**. Paste the key and leave "Allow write access" **off**. Then:

```bash
GIT_SSH_COMMAND="ssh -i ~/.ssh/github_deploy" git clone git@github.com:<owner>/<repo>.git narushi
cd narushi
git config core.sshCommand "ssh -i ~/.ssh/github_deploy"
```

**Settings and secrets:**

```bash
cp deploy/api.env.example deploy/api.env
chmod 600 deploy/api.env
openssl rand -base64 48     # use as JWT_SECRET
nano deploy/api.env         # fill in every <...>
```

Fill in the Supabase user and password from step 1.4, the JWT secret, and the first admin's mobile number, temporary password and name.

**Start it.** The first build takes several minutes on 1 OCPU.

```bash
docker compose -f deploy/compose.yml up -d --build
docker compose -f deploy/compose.yml logs -f api     # wait for "Started", then Ctrl+C
curl -s http://127.0.0.1:8080/api/health              # {"status":"UP","database":"UP",...}
```

The log should show Flyway applying the migrations and "Created first admin".

**Check Supabase now.** Run the query in ADR 0009 §3, step 4 in the SQL Editor. It must return **no rows**.

## 5. On the VM: HTTPS with Caddy

```bash
openssl rand -hex 32        # this is <PROXY_SECRET>; save it, Cloudflare needs it too
sudo cp deploy/Caddyfile /etc/caddy/Caddyfile
sudo sed -i 's/__API_HOST__/<API_HOST>/; s/__PROXY_SECRET__/<PROXY_SECRET>/' /etc/caddy/Caddyfile
sudo systemctl reload caddy
```

Check from your laptop:

```bash
curl -s https://<API_HOST>/api/health              # {"status":"UP",...}: HTTPS works
curl -s -o /dev/null -w "%{http_code}\n" https://<API_HOST>/api/public/menus   # 404: locked without the secret
```

If the certificate fails, check `sudo journalctl -u caddy --no-pager | tail -50`. The usual causes are ports 80/443 (step 2.3 and the iptables step) or a mistyped host name. Caddy retries with ZeroSSL if Let's Encrypt refuses.

## 6. Cloudflare Pages: the app

1. Cloudflare dashboard → **Workers & Pages → Create → Pages → Connect to Git**. Choose the repository.
2. Build settings:
   - Production branch: `main`.
   - Framework preset: None.
   - **Root directory:** `frontend`.
   - **Build command:** `npm run build`.
   - **Build output directory:** `dist`.
3. **Variables and secrets** for **Production**, both as type *Secret*:
   - `API_ORIGIN` = `https://<API_HOST>`.
   - `PROXY_SHARED_SECRET` = `<PROXY_SECRET>`.
   - Also add `NODE_VERSION` = the version in `frontend/.nvmrc`. If the build image doesn't offer it, use `22`.
4. Leave the **Preview** environment without `API_ORIGIN`. Preview builds of other branches then show the app but can't reach production data: their `/api` answers 500.
5. Save and deploy. The app is at `https://<PROJECT>.pages.dev`. If the name was taken, Cloudflare adds a suffix.
6. Check `https://<PROJECT>.pages.dev/api/health` in a browser. It should show `"status":"UP"`. That proves the Function, the secret and Caddy all work.

`public/_routes.json` makes Cloudflare run the Function only for `/api/*`, so the app's files are served free and unlimited. `public/_headers` makes phones pick up new versions promptly.

## 7. First login and shop setup

1. Open `https://<PROJECT>.pages.dev/login` and log in with the first admin's mobile number and temporary password. Choose a new password.
2. On the VM, remove the three `ADMIN_BOOTSTRAP_*` lines from `deploy/api.env`, then `docker compose -f deploy/compose.yml up -d`.
3. In the app:
   - **Settings:** standard prices, default times, UPI ID and QR image.
   - **Delivery areas:** pincodes and location charges.
   - **Catalogue**, then the first **Menus**.
4. Test the QR upload and download on an Android phone and an iPhone. This is a release-checklist item.

## 8. Monitoring

- **UptimeRobot**, free plan, which allows commercial use. Add an HTTP(S) monitor for `https://<PROJECT>.pages.dev/api/health` every 5 minutes, with keyword `"UP"` and email alerts. It covers Pages, the Function, Caddy, the API and the database in one check. It also keeps Supabase from pausing for inactivity.
- **Logs on the VM:**
  - `docker compose -f deploy/compose.yml logs --since 1h api` for the API, rotated at 10 MB × 5.
  - `/var/log/caddy/api.log` for Caddy.
- **Oracle idle reclaim.** Oracle may reclaim an Always Free VM if CPU, network *and* memory all stay under 20% for 7 days.
  - In week one, check the instance's **Metrics** for memory use. It should stay above 20% (0.6 GB on 3 GB).
  - Watch the sign-up email address for Oracle's idle-instance notices.
  - If it is ever reclaimed, ADR 0009 has the rebuild steps. Orders and bills are in Supabase, so they are safe.

## 9. Backups

Supabase Free keeps no backups. `.github/workflows/backup.yml` dumps the app's tables every night at 02:00 IST, encrypts them, and keeps them as a GitHub Actions artifact for 30 days.

1. **Make an encryption key** on your laptop (`brew install age`):
   ```bash
   age-keygen -o narushi-backup.key
   ```
   It prints a public key starting with `age1...`. Store `narushi-backup.key` in your password manager and nowhere else. Without it, the backups can't be read.
2. **GitHub repository → Settings → Secrets and variables → Actions → New repository secret:**
   - `BACKUP_DATABASE_URL` = `postgresql://postgres.<project-ref>:<password>@aws-1-ap-south-1.pooler.supabase.com:5432/postgres?sslmode=require`
   - `BACKUP_AGE_RECIPIENT` = the `age1...` public key.
3. Actions → **Database backup → Run workflow** once, and check that the run has an artifact.
4. **Monthly:** practise a restore into a local database. Use the `docker compose` PostgreSQL, never production:
   ```bash
   age --decrypt --identity narushi-backup.key --output restored.dump narushi-YYYY-MM-DD.dump.age
   pg_restore --list restored.dump | grep -v " SCHEMA - public " > restore.list
   pg_restore --no-owner --no-privileges --exit-on-error --use-list restore.list \
     --dbname "postgresql://narushi:narushi@localhost:5432/narushi_tiffin_restore" restored.dump
   ```
   Create the empty `narushi_tiffin_restore` database first. To restore into Supabase after real damage, use the same commands against the Supabase URL, after emptying the damaged tables. Ask before doing this for the first time.

Scheduled workflows run from the default branch (`main`), so the backup starts once this file is merged there.

## 10. Updating later

- **App:** every push to `main` redeploys Cloudflare Pages by itself.
- **API:** on the VM:
  ```bash
  cd ~/narushi && git pull && docker compose -f deploy/compose.yml up -d --build
  ```
  Flyway applies any new migrations at start-up. Expect about a minute of downtime while it rebuilds.

## 11. Pilot

Invite a small group first (MVP_ROADMAP Milestone 5). Run one full week:

- approvals;
- daily menus;
- confirmations and deliveries;
- finalising bills on Sunday;
- recording payments;
- one monthly restore practice.

Before going wider, choose a real domain.

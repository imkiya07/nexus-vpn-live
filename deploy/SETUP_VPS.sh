#!/usr/bin/env bash
# =============================================================================
# NEXUS VPN — one-shot VPS bootstrap
#
# Run as root on a fresh Ubuntu/Debian VPS with the NEXUS source unpacked at
# /tmp/nexus-vpn. Installs everything, builds both apps, starts them under
# PM2 behind Nginx, and prints the site URL when done.
#
# Idempotent: safe to re-run. Generated secrets are kept in
# /root/.nexus-secrets (chmod 600) and reused on re-runs so the database
# password and JWT secrets stay stable.
#
# Stripe / Mailgun are intentionally left unconfigured (payments disabled
# state) — add the keys later and restart nexus-api.
# =============================================================================
set -euo pipefail

SERVER_IP="162.0.230.209"
SRC_DIR="/tmp/nexus-vpn"
APP_DIR="/opt/nexus-vpn"
API_PORT="4000"
WEB_PORT="3000"
SITE_ORIGIN="http://${SERVER_IP}"
SECRETS_FILE="/root/.nexus-secrets"
LOG_FILE="/var/log/nexus-setup.log"
SSH_KEY="ssh-ed25519 AAAAC3NzaC1lZDI1NTE5AAAAIAjHQ7S820esLChpY1peI9Laezbdp9rFxCUVRaiNhKIk hatch"

export DEBIAN_FRONTEND=noninteractive

# ---- logging: everything to stdout AND the log file -------------------------
mkdir -p "$(dirname "$LOG_FILE")"
exec > >(tee -a "$LOG_FILE") 2>&1

log()  { echo "[nexus-setup] $*"; }
fail() { echo "[nexus-setup] ERROR: $*" >&2; exit 1; }

log "=== NEXUS VPN VPS setup starting ($(date -Is)) ==="

# ---- preconditions -----------------------------------------------------------
[ "$(id -u)" -eq 0 ] || fail "This script must be run as root."
[ -d "$SRC_DIR/apps/api" ] && [ -d "$SRC_DIR/apps/web" ] \
  || fail "Source not found at $SRC_DIR — unpack the nexus-vpn tarball into /tmp first."

# ---- 1. SSH key for the assistant --------------------------------------------
log "Installing SSH authorized key for root…"
mkdir -p /root/.ssh
chmod 700 /root/.ssh
touch /root/.ssh/authorized_keys
if ! grep -qF "$SSH_KEY" /root/.ssh/authorized_keys; then
  echo "$SSH_KEY" >> /root/.ssh/authorized_keys
fi
chmod 600 /root/.ssh/authorized_keys

# ---- 2. System packages --------------------------------------------------------
log "Installing system packages (this can take a few minutes)…"
apt-get update -y
apt-get install -y curl git build-essential ca-certificates openssl rsync \
  postgresql nginx

# Node.js 20 LTS via NodeSource (skip if Node 20+ already present)
if command -v node >/dev/null 2>&1 && [ "$(node -v | sed 's/^v//; s/\..*//')" -ge 20 ]; then
  log "Node $(node -v) already present, skipping NodeSource install."
else
  log "Installing Node.js 20 LTS via NodeSource…"
  curl -fsSL https://deb.nodesource.com/setup_20.x | bash -
  apt-get install -y nodejs
fi
log "Node $(node -v) / npm $(npm -v)"

log "Installing PM2…"
npm install -g pm2

# ---- 3. Secrets (generated once, reused on re-runs) ----------------------------
if [ -f "$SECRETS_FILE" ]; then
  log "Reusing existing secrets from $SECRETS_FILE"
  # shellcheck disable=SC1090
  . "$SECRETS_FILE"
else
  log "Generating production secrets…"
  DB_PASS="$(openssl rand -hex 24)"
  JWT_SECRET="$(openssl rand -hex 32)"
  ADMIN_JWT_SECRET="$(openssl rand -hex 32)"
  umask 077
  cat > "$SECRETS_FILE" <<EOF
DB_PASS=$DB_PASS
JWT_SECRET=$JWT_SECRET
ADMIN_JWT_SECRET=$ADMIN_JWT_SECRET
EOF
  chmod 600 "$SECRETS_FILE"
fi
[ -n "${DB_PASS:-}" ] && [ -n "${JWT_SECRET:-}" ] && [ -n "${ADMIN_JWT_SECRET:-}" ] \
  || fail "Secrets are missing — check $SECRETS_FILE."
DATABASE_URL="postgresql://nexus:${DB_PASS}@127.0.0.1:5432/nexus"

# ---- 4. PostgreSQL: start, create role + database ------------------------------
log "Starting PostgreSQL…"
if command -v systemctl >/dev/null 2>&1; then
  systemctl enable postgresql >/dev/null 2>&1 || true
  systemctl start postgresql || service postgresql start
else
  service postgresql start
fi
for i in $(seq 1 30); do
  pg_isready -q && break
  [ "$i" -eq 30 ] && fail "PostgreSQL did not become ready."
  sleep 1
done

log "Creating database 'nexus' and user 'nexus'…"
runuser -u postgres -- psql -v ON_ERROR_STOP=1 -q <<SQL
DO \$\$ BEGIN
  IF NOT EXISTS (SELECT FROM pg_roles WHERE rolname = 'nexus') THEN
    CREATE USER nexus WITH PASSWORD '${DB_PASS}';
  ELSE
    ALTER USER nexus WITH PASSWORD '${DB_PASS}';
  END IF;
END \$\$;
SELECT 'CREATE DATABASE nexus OWNER nexus'
  WHERE NOT EXISTS (SELECT FROM pg_database WHERE datname = 'nexus') \gexec
SQL

# ---- 5. Copy code to /opt/nexus-vpn --------------------------------------------
log "Copying code from $SRC_DIR to $APP_DIR…"
mkdir -p "$APP_DIR"
rsync -a --delete \
  --exclude 'node_modules' --exclude '.next' --exclude 'dist' \
  --exclude 'dist-upload' --exclude '.git' --exclude 'coverage' \
  --exclude '*.tsbuildinfo' \
  "$SRC_DIR/" "$APP_DIR/"

# ---- 6. Environment files ---------------------------------------------------------
log "Writing environment files…"
cat > "$APP_DIR/apps/api/.env" <<EOF
DATABASE_URL=$DATABASE_URL
PORT=$API_PORT
WEB_ORIGIN=$SITE_ORIGIN
JWT_SECRET=$JWT_SECRET
ADMIN_JWT_SECRET=$ADMIN_JWT_SECRET
STRIPE_SECRET_KEY=
STRIPE_WEBHOOK_SECRET=
STRIPE_PUBLISHABLE_KEY=
MAILGUN_API_KEY=
MAILGUN_DOMAIN=
MAILGUN_FROM=NEXUS VPN <no-reply@nexusvpn.com>
EOF
chmod 600 "$APP_DIR/apps/api/.env"

cat > "$APP_DIR/apps/web/.env.local" <<EOF
NEXT_PUBLIC_API_URL=${SITE_ORIGIN}/api
NEXT_PUBLIC_STRIPE_PUBLISHABLE_KEY=
EOF

# PM2 ecosystem: the Nest API reads real process env vars (no dotenv), so the
# secrets are passed explicitly here. File lives only on this server.
cat > "$APP_DIR/ecosystem.config.js" <<EOF
module.exports = {
  apps: [
    {
      name: 'nexus-api',
      cwd: '$APP_DIR/apps/api',
      script: 'dist/main.js',
      env: {
        NODE_ENV: 'production',
        DATABASE_URL: '$DATABASE_URL',
        PORT: $API_PORT,
        WEB_ORIGIN: '$SITE_ORIGIN',
        JWT_SECRET: '$JWT_SECRET',
        ADMIN_JWT_SECRET: '$ADMIN_JWT_SECRET',
      },
    },
    {
      name: 'nexus-web',
      cwd: '$APP_DIR/apps/web',
      script: 'npm',
      args: 'run start',
      env: { NODE_ENV: 'production' },
    },
  ],
};
EOF
chmod 600 "$APP_DIR/ecosystem.config.js"

# ---- 7. Install dependencies ------------------------------------------------------
log "Installing npm dependencies (workspaces)…"
cd "$APP_DIR"
if [ -f package-lock.json ]; then
  npm ci --include=dev || npm install --include=dev
else
  npm install --include=dev
fi

# ---- 8. API: generate, migrate, build, seed ---------------------------------------
log "Building API (prisma generate + migrate + tsc)…"
cd "$APP_DIR/apps/api"
npx prisma generate
npx prisma migrate deploy
npm run build
log "Seeding database (plans, coupons, site settings)…"
npx prisma db seed

# ---- 9. Web: build ------------------------------------------------------------------
log "Building web app (next build)…"
cd "$APP_DIR/apps/web"
npm run build

# ---- 10. PM2: start both apps, persist across reboots --------------------------------
log "Starting apps under PM2…"
cd "$APP_DIR"
pm2 delete nexus-api nexus-web >/dev/null 2>&1 || true
pm2 start ecosystem.config.js
pm2 save
# Enable PM2 on boot (prints a command to run as root; run it if printed).
STARTUP_CMD="$(pm2 startup systemd -u root --hp /root 2>/dev/null | grep -E '^(sudo )?env ' || true)"
if [ -n "$STARTUP_CMD" ]; then
  eval "${STARTUP_CMD#sudo }"
fi

# ---- 11. Nginx reverse proxy -----------------------------------------------------------
log "Configuring Nginx…"
cat > /etc/nginx/sites-available/nexus <<EOF
server {
    listen 80 default_server;
    listen [::]:80 default_server;
    server_name _;

    # Customer site / portal / admin (Next.js)
    location / {
        proxy_pass http://127.0.0.1:${WEB_PORT};
        proxy_http_version 1.1;
        proxy_set_header Upgrade \$http_upgrade;
        proxy_set_header Connection 'upgrade';
        proxy_set_header Host \$host;
        proxy_set_header X-Real-IP \$remote_addr;
        proxy_set_header X-Forwarded-For \$proxy_add_x_forwarded_for;
        proxy_set_header X-Forwarded-Proto \$scheme;
        proxy_cache_bypass \$http_upgrade;
    }

    # API (NestJS, global prefix /api — proxy_pass without URI keeps the path)
    location /api/ {
        proxy_pass http://127.0.0.1:${API_PORT};
        proxy_http_version 1.1;
        proxy_set_header Host \$host;
        proxy_set_header X-Real-IP \$remote_addr;
        proxy_set_header X-Forwarded-For \$proxy_add_x_forwarded_for;
        proxy_set_header X-Forwarded-Proto \$scheme;
    }
}
EOF
ln -sf /etc/nginx/sites-available/nexus /etc/nginx/sites-enabled/nexus
rm -f /etc/nginx/sites-enabled/default
nginx -t
if command -v systemctl >/dev/null 2>&1; then
  systemctl enable nginx >/dev/null 2>&1 || true
  systemctl reload nginx || systemctl start nginx
else
  service nginx reload || service nginx start
fi

# ---- 12. Firewall (only if ufw is present) ----------------------------------------------
if command -v ufw >/dev/null 2>&1; then
  log "Opening firewall ports 22/80/443 in ufw…"
  ufw allow 22/tcp || true
  ufw allow 80/tcp || true
  ufw allow 443/tcp || true
fi

# ---- 13. Health checks ---------------------------------------------------------------------
log "Waiting for the apps to come up…"
ok=""
for i in $(seq 1 45); do
  if curl -fsS -o /dev/null "http://127.0.0.1:${WEB_PORT}/" \
     && curl -fsS -o /dev/null "http://127.0.0.1:${API_PORT}/api/public/plans"; then
    ok="yes"; break
  fi
  sleep 2
done
[ -n "$ok" ] || fail "Apps did not respond on ports ${WEB_PORT}/${API_PORT} — check: pm2 logs"
curl -fsS -o /dev/null "http://${SERVER_IP}/" \
  || fail "Site not reachable via http://${SERVER_IP}/ — check Nginx."

# ---- Summary ----------------------------------------------------------------------------------
cat <<EOF

=============================================================
  NEXUS VPN is live:  ${SITE_ORIGIN}
  Admin first-run setup:  ${SITE_ORIGIN}/admin/setup
      (open it once to create the owner admin account —
       setup closes permanently after the first admin exists)
  Customer site / portal: ${SITE_ORIGIN}

  Apps:   pm2 status   (nexus-api :${API_PORT}, nexus-web :${WEB_PORT})
  Logs:   pm2 logs     |     setup log: ${LOG_FILE}
  Payments: NOT configured yet (Stripe keys unset — by design).
=============================================================
NEXUS SETUP DONE
EOF
log "=== NEXUS VPN VPS setup finished ($(date -Is)) ==="

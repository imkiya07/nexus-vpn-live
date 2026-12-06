#!/usr/bin/env bash
# =============================================================================
# NEXUS VPN — apply the NEXUS peer list to this WireGuard server
#
# Usage (as root, on the WireGuard server):
#   bash wg-apply-peers.sh <peers-file>
#
# The peers file is the export from the NEXUS admin panel
# (Admin -> Servers -> Peers, or GET /api/admin/servers/:id/peers?format=text):
# one peer per line —
#
#   <clientPublicKey> <tunnelIp>
#
# Lines starting with # and blank lines are ignored. The file is the
# COMPLETE desired peer set for this server: peers present in wg0.conf
# but missing from the file are removed (that is how revocations and key
# rotations propagate). The live interface is updated with `wg set` and
# the result is persisted back into /etc/wireguard/wg0.conf, so it is
# safe to run at any time and re-running it is a no-op when nothing
# changed.
#
# Environment overrides: WG_CONF (default /etc/wireguard/wg0.conf),
# WG_IFACE (default wg0).
# =============================================================================
set -euo pipefail

WG_CONF="${WG_CONF:-/etc/wireguard/wg0.conf}"
WG_IFACE="${WG_IFACE:-wg0}"

log()  { echo "[nexus-wg-peers] $*"; }
fail() { echo "[nexus-wg-peers] ERROR: $*" >&2; exit 1; }

[ "$(id -u)" -eq 0 ] || fail "This script must be run as root."
[ $# -eq 1 ] || fail "Usage: bash wg-apply-peers.sh <peers-file>"
PEERS_FILE="$1"
[ -f "$PEERS_FILE" ] || fail "Peers file not found: $PEERS_FILE"
[ -f "$WG_CONF" ] || fail "$WG_CONF not found — run WIREGUARD_SERVER_SETUP.sh first."
command -v wg >/dev/null 2>&1 || fail "wg not found — run WIREGUARD_SERVER_SETUP.sh first."

# ---- read desired peers -------------------------------------------------------
declare -A DESIRED=()
while read -r pubkey ip _rest; do
  case "$pubkey" in ''|\#*) continue ;; esac
  [ -n "${ip:-}" ] || fail "Malformed line (expected '<publicKey> <tunnelIp>'): $pubkey"
  DESIRED["$pubkey"]="$ip"
done < "$PEERS_FILE"
log "Desired peers: ${#DESIRED[@]}"

# ---- read current peers from wg0.conf -----------------------------------------
declare -A CURRENT=()
CURRENT_PUB=""
while IFS= read -r line; do
  case "$line" in
    PublicKey\ =\ *) CURRENT_PUB="${line#PublicKey = }" ;;
    AllowedIPs\ =\ *)
      if [ -n "$CURRENT_PUB" ]; then
        CURRENT["$CURRENT_PUB"]="${line#AllowedIPs = }"
        CURRENT_PUB=""
      fi
      ;;
  esac
done < "$WG_CONF"

# ---- rewrite wg0.conf: [Interface] stays, [Peer] sections rebuilt -------------
TMP_CONF="$(mktemp)"
chmod 600 "$TMP_CONF"
awk '/^\[Peer\]/{exit} {print}' "$WG_CONF" > "$TMP_CONF"
# Trim trailing blank lines of the interface block, then append peers.
sed -i -e :a -e '/^\n*$/{$d;N;ba}' "$TMP_CONF" 2>/dev/null || true
{
  for pubkey in "${!DESIRED[@]}"; do
    echo ""
    echo "[Peer]"
    echo "PublicKey = ${pubkey}"
    echo "AllowedIPs = ${DESIRED[$pubkey]}/32"
  done
} >> "$TMP_CONF"

# ---- apply live -----------------------------------------------------------------
if ip link show "$WG_IFACE" >/dev/null 2>&1; then
  # Remove live peers that are no longer desired.
  while read -r live_pub; do
    [ -n "$live_pub" ] || continue
    if [ -z "${DESIRED[$live_pub]:-}" ]; then
      wg set "$WG_IFACE" peer "$live_pub" remove
      log "removed peer $live_pub"
    fi
  done < <(wg show "$WG_IFACE" peers)

  # Add/update desired peers.
  for pubkey in "${!DESIRED[@]}"; do
    wg set "$WG_IFACE" peer "$pubkey" allowed-ips "${DESIRED[$pubkey]}/32"
  done
else
  log "Interface $WG_IFACE is not up — config updated only; it will take effect on start."
fi

# ---- persist ----------------------------------------------------------------------
cp -a "$WG_CONF" "${WG_CONF}.bak"
install -m 600 "$TMP_CONF" "$WG_CONF"
rm -f "$TMP_CONF"

# Report removals relative to the old config (informational).
for pubkey in "${!CURRENT[@]}"; do
  if [ -z "${DESIRED[$pubkey]:-}" ]; then
    log "peer dropped from config: $pubkey (was ${CURRENT[$pubkey]})"
  fi
done
log "Done: ${#DESIRED[@]} peer(s) active in $WG_CONF (backup at ${WG_CONF}.bak)."

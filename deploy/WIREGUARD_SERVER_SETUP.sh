#!/usr/bin/env bash
# =============================================================================
# NEXUS VPN — turn a fresh Ubuntu 22.04/24.04 VPS into a NEXUS WireGuard server
#
# Run as root on the VPS:
#   bash WIREGUARD_SERVER_SETUP.sh [address-range] [listen-port]
# Defaults: 10.8.0.0/24 and UDP 51820. Pick a DIFFERENT address range for
# every server (e.g. 10.9.0.0/24, 10.10.0.0/24, ...) — ranges must not
# overlap between servers, and the same range must be entered in the
# NEXUS admin panel for this server.
#
# What it does:
#   - installs wireguard + qrencode
#   - generates the server keypair (kept in /etc/wireguard/server.key,
#     never regenerated on re-runs)
#   - writes /etc/wireguard/wg0.conf (server takes the first host address
#     of the range, e.g. 10.8.0.1) and enables wg-quick@wg0
#   - enables IPv4 forwarding + NAT (masquerade) persistently
#   - opens the UDP listen port in ufw (when ufw is active)
#   - prints the exact values to paste into the NEXUS admin panel
#
# Idempotent: safe to re-run. Existing peers in wg0.conf are preserved
# (the [Interface] section is rewritten; [Peer] sections are kept).
# After customers create device keys, sync peers with wg-apply-peers.sh.
# See WIREGUARD.md for the full model.
# =============================================================================
set -euo pipefail

ADDRESS_RANGE="${1:-10.8.0.0/24}"
LISTEN_PORT="${2:-51820}"
WG_DIR="/etc/wireguard"
WG_CONF="$WG_DIR/wg0.conf"
SYSCTL_FILE="/etc/sysctl.d/99-nexus-wireguard.conf"

log()  { echo "[nexus-wg] $*"; }
fail() { echo "[nexus-wg] ERROR: $*" >&2; exit 1; }

[ "$(id -u)" -eq 0 ] || fail "This script must be run as root."
[ -r /etc/os-release ] && . /etc/os-release
[ "${ID:-}" = "ubuntu" ] || fail "This script targets Ubuntu (detected: ${ID:-unknown})."

export DEBIAN_FRONTEND=noninteractive

# ---- tunnel addresses from the CIDR -----------------------------------------
# Server = first host of the range (10.8.0.1 for 10.8.0.0/24) — the API
# allocates peer addresses from the second host upward, so this must match.
RANGE_NETWORK="${ADDRESS_RANGE%/*}"
IFS='.' read -r O1 O2 O3 O4 <<< "$RANGE_NETWORK"
PREFIX="${ADDRESS_RANGE##*/}"
case "$PREFIX" in
  24) SERVER_IP="${O1}.${O2}.${O3}.1" ;;
  *)  # generic: network address + 1 (last octet arithmetic is exact for /24+;
      # for wider ranges the +1 lands in the last octet too unless it is 255)
      SERVER_IP="${O1}.${O2}.${O3}.$((O4 + 1))" ;;
esac

# ---- packages -----------------------------------------------------------------
if ! command -v wg >/dev/null 2>&1 || ! command -v qrencode >/dev/null 2>&1; then
  log "Installing wireguard + qrencode..."
  apt-get update -qq
  apt-get install -y -qq wireguard qrencode >/dev/null
fi

# ---- server keys (generate once, keep forever) --------------------------------
mkdir -p "$WG_DIR"
chmod 700 "$WG_DIR"
if [ ! -s "$WG_DIR/server.key" ]; then
  log "Generating server keypair..."
  umask 077
  wg genkey > "$WG_DIR/server.key"
  wg pubkey < "$WG_DIR/server.key" > "$WG_DIR/server.pub"
fi
SERVER_PRIVATE_KEY="$(cat "$WG_DIR/server.key")"
SERVER_PUBLIC_KEY="$(cat "$WG_DIR/server.pub")"

# ---- default egress interface (for NAT) ---------------------------------------
DEFAULT_IFACE="$(ip -4 route show default 2>/dev/null | awk '/default/ {print $5; exit}')"
[ -n "$DEFAULT_IFACE" ] || fail "Could not determine the default network interface."

# ---- wg0.conf: rewrite [Interface], preserve existing [Peer] sections ---------
PEERS_TMP="$(mktemp)"
if [ -f "$WG_CONF" ]; then
  # Everything from the first [Peer] header onward is peer config — keep it.
  awk '/^\[Peer\]/{p=1} p' "$WG_CONF" > "$PEERS_TMP" || true
fi
umask 077
{
  echo "[Interface]"
  echo "Address = ${SERVER_IP}/${PREFIX}"
  echo "ListenPort = ${LISTEN_PORT}"
  echo "PrivateKey = ${SERVER_PRIVATE_KEY}"
  echo "PostUp = iptables -A FORWARD -i wg0 -j ACCEPT; iptables -t nat -A POSTROUTING -o ${DEFAULT_IFACE} -j MASQUERADE"
  echo "PostDown = iptables -D FORWARD -i wg0 -j ACCEPT; iptables -t nat -D POSTROUTING -o ${DEFAULT_IFACE} -j MASQUERADE"
  if [ -s "$PEERS_TMP" ]; then
    echo ""
    cat "$PEERS_TMP"
  fi
} > "$WG_CONF"
rm -f "$PEERS_TMP"
chmod 600 "$WG_CONF"

# ---- IP forwarding (persistent) -----------------------------------------------
echo "net.ipv4.ip_forward=1" > "$SYSCTL_FILE"
sysctl -p "$SYSCTL_FILE" >/dev/null

# ---- firewall -------------------------------------------------------------------
if command -v ufw >/dev/null 2>&1 && ufw status | grep -q "Status: active"; then
  ufw allow "${LISTEN_PORT}/udp" >/dev/null || true
  log "ufw: allowed ${LISTEN_PORT}/udp"
fi

# ---- enable + (re)start ---------------------------------------------------------
systemctl enable wg-quick@wg0 >/dev/null 2>&1 || true
if systemctl is-active --quiet wg-quick@wg0; then
  # syncconf applies the new config without dropping existing peers.
  wg syncconf wg0 <(wg-quick strip wg0) || systemctl restart wg-quick@wg0
else
  systemctl start wg-quick@wg0
fi

# ---- public endpoint host -------------------------------------------------------
ENDPOINT_HOST="$(curl -fsS --max-time 5 https://api.ipify.org 2>/dev/null || true)"
if [ -z "$ENDPOINT_HOST" ]; then
  ENDPOINT_HOST="$(hostname -I | awk '{print $1}')"
fi

log "WireGuard is up: wg0 listening on UDP ${LISTEN_PORT}, tunnel gateway ${SERVER_IP}"
echo ""
echo "======================================================================"
echo "  Paste these values into the NEXUS admin panel"
echo "  (Admin -> Servers -> Add manual server, Protocol = WireGuard):"
echo "======================================================================"
echo "  Endpoint host:    ${ENDPOINT_HOST}"
echo "  Endpoint port:    ${LISTEN_PORT}"
echo "  Server public key: ${SERVER_PUBLIC_KEY}"
echo "  Address range:    ${ADDRESS_RANGE}"
echo "  DNS servers:      1.1.1.1"
echo "  MTU:              1420"
echo "======================================================================"
echo "  Then, whenever customers create device keys, export the peer list"
echo "  from the same admin page (Peers button) and apply it here with:"
echo "    bash wg-apply-peers.sh peers.txt"
echo "======================================================================"

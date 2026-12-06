# NEXUS VPN — WireGuard

WireGuard is the modern, fast VPN protocol (the class of protocol NordVPN
markets as "NordLynx"). NEXUS supports it end to end — API, web portal,
admin panel and the mobile app — alongside the existing OpenVPN support.

> **Honest status:** every server in the live list today comes from the
> free VPN Gate feed, and VPN Gate is **OpenVPN-only**. WireGuard
> activates the moment the owner rents his first VPS and registers it as
> a server (about 10 minutes, below). Nothing in the WireGuard path is
> stubbed: peers, key generation, IP allocation and config rendering are
> fully implemented and tested — they simply have no WireGuard server to
> attach to until one is added.

## The model

- **One peer per device key, per server.** A WireGuard "peer" is the
  pairing of one customer device key with one WireGuard server
  (`WireGuardPeer` row: deviceKeyId × serverId). A customer with 2
  device keys and access to 3 WireGuard servers has up to 6 peers.
- **Keypairs are generated server-side** when a peer is created, using
  Node's built-in X25519 (WireGuard keys are raw Curve25519 keys;
  verified against the RFC 7748 test vector). The client private key is
  returned **once** in the device-key create/rotate response — the same
  pattern as the device-key secret itself — and is stored
  AES-256-GCM-encrypted at rest (key derived from `WG_ENCRYPTION_KEY`,
  falling back to `JWT_SECRET`) so the API can render the customer's
  `.conf` on demand. Only the customer who owns the device key can ever
  download that `.conf`.
- **Peers are created eagerly and lazily.** Creating or rotating a
  device key immediately creates peers on every enabled WireGuard
  server. If a server is added later, the peer is created on the
  customer's first config download for that server. Revoking a device
  key deletes its peers and frees the tunnel IPs.
- **IP allocation.** Each WireGuard server has an `addressRange`
  (e.g. `10.8.0.0/24`). The server itself takes the first host address
  (`.1`); peers are allocated sequentially from the second host (`.2`,
  `.3`, …), skipping used addresses. A database unique constraint on
  `(serverId, tunnelIp)` guarantees no duplicates. Use a **different
  range for every server** (10.8.0.0/24, 10.9.0.0/24, …).
- **The server only trusts registered peers.** A `.conf` is useless
  until the server's `wg0` knows the peer's public key. Syncing that is
  a deliberate admin step (below) — the API never reaches into servers.

## Turn a rented VPS into a NEXUS WireGuard server (~10 minutes)

1. **Rent a VPS** (Ubuntu 22.04 or 24.04) in the country you want to
   offer. Any cheap KVM VPS with a public IPv4 works.
2. **Copy the scripts over and run the setup** as root:
   ```bash
   scp deploy/WIREGUARD_SERVER_SETUP.sh deploy/wg-apply-peers.sh root@<vps-ip>:~/
   ssh root@<vps-ip>
   bash WIREGUARD_SERVER_SETUP.sh 10.8.0.0/24        # pick a fresh range per server
   ```
   The script installs WireGuard, generates the server keypair, enables
   forwarding + NAT, starts `wg-quick@wg0` on UDP 51820, and **prints
   the exact values for the admin panel**. It is idempotent — re-running
   keeps the server keys and existing peers.
3. **Register the server** in the NEXUS admin panel:
   Admin → Servers → Add manual server, Protocol = **WireGuard**, and
   paste the printed endpoint host, port, server public key and address
   range. Set name/country/city/tier as usual and save.
   The server immediately appears in the public/portal/app server lists
   with a WireGuard badge.
4. **Sync peers** whenever customers create device keys (and after
   revocations/rotations): in the admin panel open the server's
   **Peers** export, save the text file, copy it to the VPS and apply:
   ```bash
   bash wg-apply-peers.sh peers.txt
   ```
   The export is the complete desired peer set — the script adds new
   peers, updates changed ones, and removes peers that are gone
   (revoked/rotated keys), live via `wg set` and persisted to
   `/etc/wireguard/wg0.conf`.

## How customers connect

- **Mobile app (Android):** pick the WireGuard server and tap Connect —
  the app fetches the `.conf` for the account's device key (creating a
  key automatically if none exists) and starts the tunnel via
  `wireguard_flutter`. iOS in-app connect needs a dedicated WireGuard
  Network Extension that is not built yet — see `IOS_SETUP.md` in
  `nexus-vpn-mobile/`; until then iOS customers import the `.conf`
  into the official WireGuard app.
- **Web portal:** Servers → (choose device key) → "Download WireGuard
  config", then import the `.conf` into any WireGuard client.
- **Access rules are identical to OpenVPN:** free-tier WireGuard
  servers are open to everyone; premium ones return
  `403 PREMIUM_REQUIRED` without an active premium subscription.

## Config shape

`GET /api/portal/servers/:id/wireguard-config?deviceKeyId=…` renders:

```ini
[Interface]
PrivateKey = <client private key>
Address = 10.8.0.2/32
DNS = 1.1.1.1
MTU = 1420

[Peer]
PublicKey = <server public key>
Endpoint = <endpointHost>:51820
AllowedIPs = 0.0.0.0/0
PersistentKeepalive = 25
```

Full endpoint/field documentation lives in `API_CONTRACT.md`.

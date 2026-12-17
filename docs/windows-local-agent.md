# Windows local agent plan

## Goal

Run a small Windows service on the production LAN. It reads device status locally when a supported interface is confirmed, normalizes the readings, then sends them outward to the Vercel-hosted dashboard. The Windows machine does not accept public inbound connections, and the Vercel app never tries to reach private LAN addresses.

## Proposed shape

```text
Production devices
   │ local protocols (adapter-specific)
Windows agent service
   │ outbound HTTPS telemetry POST
Vercel API → managed database → dashboard
```

- Implement the agent in Python, matching the existing backend and device-adapter language.
- Run it as a Windows Service with automatic startup and restart recovery. Keep setup, upgrade, and diagnostics in a small signed or otherwise integrity-checked installer/package; decide the packaging method after the first adapter works.
- Keep a device inventory/config file with stable internal IDs, cart/location, adapter type, address or discovery method, and explicitly enabled read capabilities. Do not assume fixed IPs or silently enroll devices from scans.
- Each adapter owns its protocol, timeout, retry, parsing, and capability declarations. Start with one read-only adapter at a time after the exact model, firmware, protocol, and vendor documentation are confirmed.
- Normalize readings as `{deviceId, observedAt, receivedAt, source, status, metrics, error}`. Include units and quality/freshness; never represent a missing or stale reading as live.
- Buffer a bounded amount of telemetry locally during internet outages, with age/size limits and deduplication. Upload oldest retained observations after reconnect, while publishing current health.
- Authenticate the agent with a unique revocable credential held in Windows-protected storage. Send only outbound HTTPS to a fixed configured service URL. Never log credentials or raw secrets.
- For this monitoring phase, the agent only reads and reports. Remote commands require a separately designed authenticated queue, capability allowlist, audit record, expiry, and per-operation safety review.

## Cloud dependency

Vercel's current `/api/devices` endpoint fetches EcoFlow directly and has no telemetry ingestion or durable database. Before the local agent can feed the dashboard, add an authenticated ingestion endpoint and managed database (or a separately hosted ingestion service plus database). Do not store shared telemetry in Vercel function memory or its temporary filesystem. The dashboard will need a normalized status endpoint that can show both the agent's local readings and EcoFlow cloud fallback, including which source is active and when it was last seen.

## Rollout sequence

1. Confirm the Windows host, account/service permissions, LAN topology, and whether the host can reach the devices without a VPN.
2. Confirm exact models/firmware and supported read-only APIs for each equipment family. Use official vendor documentation or the installed gear's configuration; do not infer protocols from product names.
3. Build agent health reporting and one read-only adapter, with timeouts, bounded retries, tests against captured non-secret responses, and clear diagnostics.
4. Add authenticated cloud ingestion and durable storage; document credential enrollment and revocation.
5. Install on the Windows host, validate connectivity and freshness locally, then connect the dashboard to stored agent telemetry.
6. Add further adapters only after their model and status fields are verified. Design write/control operations as a separate milestone.

## Unknowns to resolve

- Exact Opengear frame models, firmware, and API access method.
- Exact UniFi switch model and whether status is available through the local controller/API.
- Lectrosonics DSQD model/firmware and supported local monitoring interface.
- Exact AJA router model and supported status/control interface for the DIT and VTR units.
- Windows host identity, network/VLAN access, internet reliability, and local IT restrictions.
- Database/provider, agent enrollment/revocation workflow, retention period, and desired status freshness.

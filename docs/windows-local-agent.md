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

## Local discovery strategy

Use a layered, allowlisted discovery workflow, not a blind network sweep:

1. **Seeded inventory first.** Keep the known cart/room, hardware type, serial number, and approved management interface in a local inventory. Serial/model is the strongest asset identity when a device exposes it; the app should assign a stable internal ID and retain MAC/IP as observed network addresses.
2. **UniFi controller and switch inventory.** If the site has an authorized UniFi Network application, query its local version-specific API for adopted UniFi devices and client/network observations. The UniFi Network application documents its local API under Network → Integrations. For device/port mapping, inspect switch topology/neighbor information where available.
3. **DHCP lease and reservation data.** Use the actual DHCP server's API/export as an address-to-client hint, and create reservations for managed equipment where production network policy allows. A lease may be keyed by client identifier rather than only MAC and is time-bounded, so neither value should become the dashboard's permanent device ID.
4. **LLDP from managed switches.** Read neighbor tables from the switch/controller to learn which device is attached to which port. This gives better physical-location hints than an IP scan, but is available only if the endpoint and LLDP configuration expose it.
5. **Vendor or standards-based management APIs.** Poll an explicitly configured device by its known management address using the supported read-only API/protocol. Examples to investigate after model confirmation: UniFi local API or SNMPv3; Opengear REST API or SNMP; DSQD Ethernet monitoring through Lectrosonics Wireless Designer-compatible interfaces; and AJA KUMO's documented web/REST or GVG protocol if the router is confirmed to be KUMO. Do not assume that a product-family label means every model offers the same endpoints.
6. **Optional passive/service discovery.** mDNS/DNS-SD, SSDP, and similar link-local announcements can find some services on the same LAN, but many production devices do not advertise useful records, and multicast is commonly blocked between VLANs. Treat a result as a candidate only.
7. **Narrow active checks last.** After the network owner approves the exact management VLAN/subnet and rate, test only known addresses or a small authorized range for reachability and documented management ports. ARP tables, ping, and port checks show that something answered; they do not reliably prove the hardware model or authorize monitoring.

### MAC versus IP

- **MAC address:** useful for correlating a wired endpoint with a switch port, DHCP lease, or vendor OUI. It is normally visible only on the local Layer 2 segment or through network infrastructure. A device can have multiple MACs, replace a network card, or change interfaces, so MAC alone is not a durable identity.
- **IP address:** required to contact most device APIs, but can change under DHCP and may not be reachable across VLAN/firewall boundaries. Prefer DHCP reservations or documented static management addresses after coordination with the network owner; persist the device identity separately from the current IP.
- **Recommendation:** stable internal asset ID linked to model/serial + cart/location; store current IP, MAC(s), switch/port, source, and last-seen as mutable observations. Discovery proposes candidates; an operator confirms and enrolls them. Do not auto-control or auto-assign a newly found device.

Use read-only credentials, least-privilege VLAN access, tight timeouts, modest polling, and explicit subnet allowlists. Avoid default credentials, broad port scans, configuration writes, or running two DHCP servers.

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
- Exact monitor models/types: Duoscope model on each Video cart, Leader instruments in the DIT and Sound booths, and the OUT monitors in VTR, DIT, and Engineering/Loader.
- Windows host identity, network/VLAN access, internet reliability, and local IT restrictions.
- Database/provider, agent enrollment/revocation workflow, retention period, and desired status freshness.

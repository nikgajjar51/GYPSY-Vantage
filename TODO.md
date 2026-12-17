# Next steps

## Current UI milestone

- [x] Build the home page around four primary carts, grouped into Sound (A/B) and Video (A/B).
- [x] Use the full labels Sound A Cart, Sound B Cart, Video A Cart, and Video B Cart.
- [x] Add editable account-name matching in `static/config/cart-layout.json`.
- [x] Add cart summary pucks with overall state, battery, output, and runtime when supported.
- [x] Add cart detail routes with EcoFlow readings, freshness, errors, and future UniFi/Opengear placeholders.
- [x] Add a separate EcoFlow page for the account device list.
- [x] Show matched Comms Cart and Loader devices in a collapsed section only while offline.
- [ ] Replace starter aliases with the exact EcoFlow account names for each cart, Comms Cart, and Loader.
- [ ] Inspect live DELTA 2 Max and DELTA 3 payloads; confirm battery, output, input, and runtime field names and units. Remove any unverified aliases.
- [ ] Verify the dashboard against a live deployment/account and confirm all four cart assignments.
- [x] Add per-cart equipment slots and Overview/Power/system tabs for Lectrosonics, UniFi, and Opengear.
- [x] Add shared DIT and VTR AJA 32×32 router inventory page.
- [x] Add one Duoscope monitor slot to each Video cart and shared Leader/OUT monitor slots by room.
- [x] Add a dedicated Monitors inventory page and monitor tabs for Video carts.
- [ ] Confirm exact hardware models, firmware, and supported read-only interfaces before implementing live status or controls.

## Later milestones

- [ ] Revisit dashboard authentication before broad sharing or operational use.
- [ ] Design and build the Windows local agent and its secure cloud connection (plan: `docs/windows-local-agent.md`).
- [ ] Add authenticated telemetry ingestion and durable storage before connecting Windows agent data to the Vercel dashboard.
- [x] Document a layered local discovery plan using confirmed inventory, controller/DHCP data, LLDP, vendor APIs/SNMP, service discovery, and tightly scoped active checks.
- [ ] Add UniFi and Opengear adapters after confirming the specific equipment and read-only status sources.
- [ ] Define freshness thresholds and safe polling cadence from the supported API limits and observed behavior.

## Confirmed decisions

- The four primary carts are Sound A, Sound B, Video A, and Video B.
- Each primary cart has one EcoFlow; match it using EcoFlow account device names.
- Comms Cart and Loader appear in the collapsed section only when offline.
- This milestone is read-only and cloud-hosted. The local agent will run on Windows when that later milestone begins.
- EcoFlow units and telemetry fields vary; unknown readings must remain unavailable rather than being guessed.

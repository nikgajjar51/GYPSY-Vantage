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
- [ ] Polish and verify the dashboard's mobile-friendly layout across phone and tablet sizes.
- [ ] Refine each home cart puck to prioritize EcoFlow battery %, estimated runtime, and output watts; show input watts when charging.
- [ ] Add a compact equipment-health summary to each puck (Sound: DSQD count and UniFi state; Video: Opengear and Duoscope state), plus overall state and last successful update time.
- [ ] Derive cart state from the worst confirmed device state and freshness; label runtime as an estimate and show unavailable/stale data honestly.
- [ ] Keep detailed input/output readings and per-device diagnostics inside the cart detail tabs; keep shared AJA DIT/VTR routers on the shared systems page unless assigned to a cart.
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
- Suggested cart-summary priority: EcoFlow battery percentage, estimated runtime, and output watts; show input watts when charging. Include a compact gear-health summary, overall state, and last successful update. Detail pages hold the deeper readings.
- Sound cart gear summary should eventually cover six DSQD receivers and UniFi switch health. Video cart summary should cover Opengear and Duoscope health. Do not show fabricated device status before integrations exist.
- Overall cart health should reflect the least healthy confirmed component and data freshness; stale and unavailable readings must be visually distinct from healthy/live readings.
- The intended mobile experience is a responsive, touch-friendly dashboard, not just a scaled desktop layout; validate navigation, cart pucks, equipment tabs, and detail grids on small screens.
- Discovery should be layered and allowlisted: known inventory/serials, controller and DHCP records, LLDP/managed-switch data, supported vendor APIs or SNMP, optional link-local service discovery, then narrow authorized reachability checks. MAC and IP are mutable network observations, not permanent asset identity; discovery proposes candidates for human confirmation.
- The Windows agent should run locally on the production LAN and send telemetry outbound over HTTPS. Vercel needs authenticated ingestion plus durable storage before accepting that data. Agent monitoring is read-only until device-specific control is separately designed and reviewed.
- Monitor inventory: one Duoscope on each Video cart; one Leader monitor in DIT and one in Sound; two OUT monitors in each of VTR and DIT; one OUT monitor in Engineering/Loader. Exact monitor models remain unknown.
- Shared AJA routers are one 32×32 unit at DIT and one at VTR; keep them outside cart summaries unless a cart assignment is later confirmed.

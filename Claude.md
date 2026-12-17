# GYPSY Vantage — Project Brief and Architecture

## Purpose

GYPSY Vantage is a custom, mobile-friendly dashboard for monitoring and controlling equipment used by GYPSY Village and its carts, both on set and remotely. The system will grow to cover EcoFlow power stations first, then AJA routers, Lectrosonics D² devices, UniFi gear, a Sol-Ark battery truck, Luminex switches, and other production control equipment.

This file is the durable project overview for Claude and other coding assistants. Keep it current as decisions are made. Treat this as an evolving system: add concrete device models, protocols, capabilities, and operational details as they are confirmed. Do not invent undocumented device behavior. The current architecture below is a recommendation for discussion, not a record that the user has approved every component.

## Product goals

- Show the status and health of deployed equipment in a clear, mobile-friendly interface.
- Provide deliberate, permission-controlled remote actions where a device supports them.
- Work from a local host on a Raspberry Pi or Windows machine that can reach on-site devices.
- Make remote viewing and control available through a hosted web application.
- Add equipment families incrementally without coupling the dashboard to any one vendor's API.
- Make stale data, connectivity loss, command outcomes, and errors visible rather than presenting old values as live.

## Current repository state

The repository currently contains a read-only EcoFlow dashboard and non-EcoFlow equipment inventory framework. `app.py` is the Vercel entry point; `api/` contains FastAPI routes; `services/ecoflow/` signs requests to the legacy IoT Open API and normalizes account devices; `static/` holds the HTML, CSS, configuration, and modular browser JavaScript. EcoFlow credentials are configured as server environment variables. The interface has a four-cart Sound/Video overview, per-cart detail routes and equipment tabs, separate EcoFlow, AJA, and monitor inventory pages, and an offline-only collapsed section for matched Comms/Loader devices. The account-name aliases in `static/config/cart-layout.json` are starter assumptions and must be reconciled with the real account. Non-EcoFlow gear is represented as configured slots only; no live status adapters or controls are implemented. Telemetry field aliases still require validation against actual EcoFlow payloads. The app supports manual refresh and does not write device settings or persist history. Dashboard login is deliberately deferred; until added, the public URL exposes device telemetry. `docs/windows-local-agent.md` records the proposed Windows agent, local discovery strategy, and required ingestion/database work. `vercel-demo/` remains an empty experiment folder, not production architecture.

## Confirmed user requirements

- **Current milestone:** build a read-only EcoFlow status dashboard hosted on Vercel. For now, it calls EcoFlow's cloud API directly; no local agent or device controls are part of this milestone. The local agent, when added, will run on Windows.
- Use the user's existing EcoFlow Access Key / Secret Key for the initial dashboard unless compatibility checks show a specific need to migrate to the newer V3 API. Keep both credentials server-side.
- **Authentication is deferred:** the current dashboard has no username or password. Add access control before broad sharing or operational use.
- **Home page:** show exactly four primary cart overviews, grouped under Sound and Video with A/B carts in each group. Use the full names **Sound A Cart**, **Sound B Cart**, **Video A Cart**, and **Video B Cart** in the UI; expand legacy labels such as `SND A` and `VDO B` instead of showing abbreviations.
- **Cart assignment:** match EcoFlow units to cart slots using their EcoFlow account device names. Keep the matching rule explicit and configurable; do not assign devices from model names or telemetry guesses.
- **Cart puck:** summarize each primary cart with an overall state, remaining runtime when supported, output watts, and battery percentage. Clicking a cart opens its detailed view with EcoFlow readings such as input/output power, freshness, and device errors.
- **Cart overview priority:** put EcoFlow battery %, estimated runtime, and output watts first; show input watts when charging. Add a compact equipment-health summary (Sound: DSQD status count and UniFi state; Video: Opengear and Duoscope state), overall cart state, and last successful update. Keep detailed readings and per-device diagnostics in cart tabs. Derive overall health from the worst confirmed component and its freshness; distinguish stale/unavailable data from live status. Runtime is an estimate and must not be shown as guaranteed.
- **Offline secondary carts:** put Comms Cart and Loader devices in a collapsed offline section below the four primary carts, and show them there only while offline. They do not appear on the four-cart home overview while online.
- **Navigation:** add side navigation for each cart's detail view and a separate EcoFlow page for the EcoFlow-specific device view. Leave clear extension points for future UniFi and Opengear status on each cart; those integrations are not part of this UI milestone.
- **Equipment inventory framework:** each Sound cart has six Lectrosonics DSQD slots and one UniFi switch slot; each Video cart has one Opengear frame and one Duoscope monitor slot. List two shared AJA 32×32 routers (DIT and VTR), one Leader monitor in each of the DIT and Sound booths, two OUT monitors in each of VTR and DIT, and one OUT monitor in Engineering/Loader. These are inventory/UI slots only until exact models, firmware, and supported read-only interfaces are verified.
- **Mobile interface:** keep the dashboard responsive and touch-friendly on phones and tablets; validate navigation, summary pucks, equipment tabs, and detail cards at small viewport sizes.
- **Local discovery direction:** use confirmed asset inventory/serials as identity and treat MAC/IP as mutable observations. Prefer controller and DHCP records, managed-switch LLDP/topology, supported vendor APIs/SNMP, optional link-local discovery, then narrowly scoped authorized reachability checks. Discovery only proposes devices for human confirmation; do not silently enroll or control discovered gear. See `docs/windows-local-agent.md`.
- Metric aliases, especially runtime remaining and DELTA 3 fields, must be verified from actual API payloads before display. Unknown or stale data must not be presented as current.
- EcoFlow telemetry should use the local device path whenever the local host can reach the device. If the local path is unreachable, use EcoFlow's cloud path when that model/account supports it. This is a local-first fallback policy, not a guarantee that every EcoFlow model supports both paths.
- The user wants both Claude and Codex to audit each other's work, and to audit the user's own contributions as needed. Apply extra scrutiny to major changes and code that could cause serious breakage, data loss, security exposure, or unsafe equipment behavior.

## Recommended system shape

Use a **local equipment agent plus a hosted control plane**.

1. **Local agent (Raspberry Pi or Windows host):** discovers/configures reachable devices, communicates with them over the site LAN, and uses a vendor cloud API as fallback when the local path is unreachable and the device/account supports that path. It normalizes readings and sends telemetry to the hosted service. It also receives approved commands, validates them against device capabilities and local policy, executes them, and reports results. Package the agent so it can run as a service and recover after restarts or network interruptions.
2. **Hosted application/API:** authenticates users and local agents, stores sites, equipment, telemetry, and command history, provides dashboard/API access, and queues remote commands for the appropriate local agent. It should not need inbound access to the venue LAN.
3. **Browser UI:** reads current status/history and issues authenticated commands through the hosted API. Display last-seen time and data freshness on every relevant device view.

Prefer **outbound-only agent connections** to the hosted service (HTTPS requests, or a persistent outbound WebSocket if the command latency warrants it). Avoid exposing the local machine, router, or device APIs directly to the public internet. A polling command queue is a simple first implementation; move to an outbound persistent connection only if measured latency or scale requires it.

### Suggested stack

- Keep Python for the local agent and device adapters; FastAPI is appropriate for a local diagnostics/configuration API if one is needed.
- For the hosted dashboard, use a conventional web framework that deploys cleanly to Vercel (for example, Next.js/TypeScript) if the current `vercel-demo` is only a minimal demo. Keep the cloud API thin and stateless.
- Use a managed database for durable structured data. PostgreSQL is a strong default for the relational data and history described here. Vercel connects to external database providers through integrations; do not assume that a Vercel deployment automatically includes a database. Neon, Supabase, and other providers are candidates, not selected services. Compare current pricing, limits, region, backup/recovery, and connection guidance before choosing one. Never use a serverless function's local filesystem or process memory as durable shared storage.
- Python/FastAPI can remain on the cloud side if there is a specific need and the deployment/runtime constraints are verified. It is not inherently wrong, but a long-running FastAPI process or device poller should not be placed in a serverless Vercel function. Keep continuous polling and LAN access in the local agent.

These are architectural defaults, not commitments to add every component immediately. Begin with one EcoFlow adapter, one authenticated agent, a small cloud API, and the smallest useful dashboard.

## Data and command flow

### Telemetry

Local agent → authenticated ingestion endpoint → validation and persistence → dashboard.

Store timestamped observations with the source timestamp when available and the time received by the server. Include unit, quality/freshness, and source metadata. Do not overwrite history when updating the latest reading. The UI may use a latest-state view backed by the newest observation.

### Control

User → authenticated cloud API → persisted command/queue → local agent fetches command → adapter checks capability and executes → agent reports accepted/running/succeeded/failed result → UI shows final state.

Commands must be auditable and idempotent where practical. Give each command an ID, actor, target, requested operation, creation/expiry time, and outcome. Never report success merely because the cloud accepted a request. Mark commands that expire without execution. Start with read-only monitoring until a device-specific write operation has been verified and its safety behavior documented.

## Core domain model

Use stable internal IDs rather than MAC addresses or vendor serial numbers as primary keys. A MAC address can help local discovery but may be unavailable, duplicated, randomized, or changed; it is not reliable identity or authentication.

Expected concepts:

- **Organization / site / cart:** ownership and deployment grouping.
- **Agent:** an enrolled local collector, its software version, last contact, and assigned site.
- **Device:** vendor, model, serial or vendor ID where available, site, adapter, connection method, capabilities, and enabled state.
- **Telemetry observation:** device, metric key, value, unit, observed/received timestamps, and quality.
- **Command / command result:** requested operation, actor, lifecycle state, timestamps, expiry, and result/error.
- **Audit event:** security-relevant enrollment, configuration, and control actions.

Represent capabilities and metrics explicitly. Examples such as battery percentage, input/output power, temperature, grid state, and switch/port state are illustrative; define actual fields from each device/API and preserve vendor payloads only when useful for diagnostics and with appropriate retention limits.

## EcoFlow-first plan

1. Inventory the EcoFlow models, firmware, network setup, and supported local and vendor-cloud integration paths for the actual units. Capabilities and availability may vary by model and account; verify them rather than assuming both paths exist.
2. For each model, prefer local communication while reachable. If local communication fails, attempt cloud access only if configured and supported. Track which path produced each observation, expose the active/fallback/unavailable state, and do not mark the device offline until all configured paths fail.
3. Define the initial metrics and their units, timestamps, update cadence, and stale-data threshold with the user.
4. Implement an EcoFlow adapter behind a common device interface. Keep vendor-specific authentication, parsing, retries, path selection, and rate limits inside the adapter.
5. Build local discovery as an optional helper. MAC/IP scans should produce candidates for explicit enrollment, not silently authorize control or assume a fixed IP.
6. Send normalized telemetry through the agent to the cloud and show freshness, connection state, source path, and meaningful error messages. Deduplicate or reconcile overlapping observations and retain source timestamps/receive timestamps so a path switch does not make old data look current.
7. Add control only after confirming supported operations, safety constraints, API limits, and how results are acknowledged. Require confirmation for consequential actions and retain an audit trail.

Do not guess an API refresh interval. Respect documented vendor limits and measure actual update behavior. Use backoff on errors, jitter to avoid synchronized polling, and a configurable cadence. Avoid high-frequency polling that burns battery, overloads a device/API, or creates unnecessary cloud writes.

## Security and reliability requirements

- Use TLS for agent-to-cloud and browser-to-cloud traffic.
- Enroll agents with revocable credentials; store secrets outside source control and rotate them. Do not use a shared hard-coded token.
- Authenticate users and enforce site/device-level authorization for control actions.
- Validate payload size, schema, timestamps, metric types, and command targets at the server boundary.
- Restrict local agent network access to the devices and services it needs where practical.
- Keep secrets, raw credentials, and sensitive vendor payloads out of logs.
- Use timeouts, bounded retries, exponential backoff, and offline buffering with a clear retention limit. Protect against duplicate telemetry and command execution.
- Surface agent version, last contact, device last-seen time, and degraded/error state.
- Keep an audit trail for enrollment, configuration changes, and control actions.
- Do not make safety-critical decisions based solely on stale telemetry or cloud connectivity.

## Implementation guidance for coding assistants

- Read this file and the relevant existing code before proposing or making changes.
- Keep the architecture modular: shared domain/API contracts, vendor adapters, local agent, cloud service, and UI should have clear boundaries.
- Prefer small, reviewable increments. For each increment, state assumptions, changed files, and how it was verified.
- Audit meaningful work across authors: Claude reviews Codex changes, Codex reviews Claude changes, and either may review user-provided code or design decisions when useful. For major changes and code with high impact (deployment, database migrations/deletion, credentials/authentication, network exposure, or equipment control), perform a focused second review before treating it as ready. State concrete findings and unresolved risks; do not rubber-stamp work or imply that review guarantees zero defects.
- Separate **confirmed requirements**, **proposals**, and **unknowns** in plans and documentation. Do not silently turn a recommendation in this file into an approved decision.
- When a missing fact could change device compatibility, connectivity, safety, data handling, cost, or deployment, pause that dependent implementation and ask the user a specific question. Continue only independent work. Do not fill gaps with plausible-sounding guesses.
- Before relying on vendor APIs, device protocol details, cloud provider behavior, or current limits/pricing, consult authoritative current documentation where available and identify the source. If the source is unavailable or ambiguous, mark the behavior unverified and ask for confirmation.
- Never claim code or behavior is verified unless the relevant check was actually run. Report what was checked and what remains unchecked. No assistant can promise a mistake-free result; reduce errors through explicit assumptions, documentation checks, focused changes, and verification.
- Do not add credentials, real device identifiers, or production endpoints to the repository.
- Do not invent vendor API endpoints, protocol details, metrics, or control capabilities. Mark unknowns and ask for device/API documentation when needed.
- Keep control disabled by default until the specific device, operation, authorization, safe failure behavior, and user confirmation requirements are documented and reviewed.
- Avoid introducing infrastructure or dependencies until a concrete requirement calls for them.
- Keep this document aligned with decisions actually adopted; label proposals as proposals until selected.

## Open architecture decisions

- Exact EcoFlow models and their supported local/cloud integration methods.
- Exact EcoFlow account device names for the four carts, Comms Cart, and Loader devices, and the verified telemetry fields each model returns.
- Which local and EcoFlow cloud paths are actually supported by each installed model/account, and what credentials, permissions, latency, and rate limits apply.
- Whether the first milestone is strictly monitoring or includes remote control; if control is included, which individual operations are in scope.
- How the future Windows local agent will be installed and updated.
- Hosted database/provider, authentication provider, and data retention needs.
- How the Vercel dashboard will authenticate users and where any future persistent history will be stored.
- Number of sites/agents/users and expected telemetry volume.
- Which control actions are in scope and what confirmation/authorization each requires.
- Offline buffering duration, alerting requirements, and remote support expectations.

Update these decisions as the project progresses. Do not block the initial read-only EcoFlow prototype on choices that can safely remain configurable.

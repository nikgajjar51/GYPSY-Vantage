# GYPSY Vantage — Project Brief and Architecture

## Purpose

GYPSY Vantage is a custom, mobile-friendly dashboard for monitoring and controlling equipment used by GYPSY Village and its carts, both on set and remotely. The system will grow to cover EcoFlow power stations first, then AJA routers, Lectrosonics D² devices, UniFi gear, a Sol-Ark battery truck, Luminex switches, and other production control equipment.

This file is the durable project overview for Claude and other coding assistants. Keep it current as decisions are made. Treat this as an evolving system: add concrete device models, protocols, capabilities, and operational details as they are confirmed. Do not invent undocumented device behavior.

## Product goals

- Show the status and health of deployed equipment in a clear, mobile-friendly interface.
- Provide deliberate, permission-controlled remote actions where a device supports them.
- Work from a local host on a Raspberry Pi or Windows machine that can reach on-site devices.
- Make remote viewing and control available through a hosted web application.
- Add equipment families incrementally without coupling the dashboard to any one vendor's API.
- Make stale data, connectivity loss, command outcomes, and errors visible rather than presenting old values as live.

## Current repository state

The repository is an early scaffold. `app.py` contains a minimal FastAPI app, `requirements.txt` currently lists FastAPI, and `vercel-demo/` is an existing experiment. `README.md` describes the dashboard goal. The TODO mentions discovering a local device by MAC address, a mobile GUI, manual refresh, and deciding a suitable EcoFlow API refresh interval. Inspect existing code before changing direction; do not assume the demo is production architecture.

## Recommended system shape

Use a **local equipment agent plus a hosted control plane**.

1. **Local agent (Raspberry Pi or Windows host):** discovers/configures reachable devices, communicates with them over the site LAN or their vendor cloud API, normalizes readings, and sends telemetry to the hosted service. It also receives approved commands, validates them against device capabilities and local policy, executes them, and reports results. Package the agent so it can run as a service and recover after restarts or network interruptions.
2. **Hosted application/API:** authenticates users and local agents, stores sites, equipment, telemetry, and command history, provides dashboard/API access, and queues remote commands for the appropriate local agent. It should not need inbound access to the venue LAN.
3. **Browser UI:** reads current status/history and issues authenticated commands through the hosted API. Display last-seen time and data freshness on every relevant device view.

Prefer **outbound-only agent connections** to the hosted service (HTTPS requests, or a persistent outbound WebSocket if the command latency warrants it). Avoid exposing the local machine, router, or device APIs directly to the public internet. A polling command queue is a simple first implementation; move to an outbound persistent connection only if measured latency or scale requires it.

### Suggested stack

- Keep Python for the local agent and device adapters; FastAPI is appropriate for a local diagnostics/configuration API if one is needed.
- For the hosted dashboard, use a conventional web framework that deploys cleanly to Vercel (for example, Next.js/TypeScript) if the current `vercel-demo` is only a minimal demo. Keep the cloud API thin and stateless.
- Use managed PostgreSQL for durable structured data. A Vercel-compatible Postgres provider such as Neon, or a managed platform such as Supabase, is a better fit than treating Vercel's serverless filesystem or process memory as a database. Select one provider before implementation and document its migrations, backup, and retention plan.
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

1. Inventory the EcoFlow models, firmware, network setup, and available integration path for the actual units. Distinguish local/LAN access from vendor-cloud API access; capabilities and availability may vary by model and account.
2. Define the read-only metrics required for the first dashboard and their units, timestamps, update cadence, and stale-data threshold.
3. Implement an EcoFlow adapter behind a common device interface. Keep vendor-specific authentication, parsing, retries, and rate limits inside the adapter.
4. Build local discovery as an optional helper. MAC/IP scans should produce candidates for explicit enrollment, not silently authorize control or assume a fixed IP.
5. Send normalized telemetry through the agent to the cloud and show freshness, connection state, and meaningful error messages.
6. Add control only after confirming supported operations, safety constraints, API limits, and how results are acknowledged. Require confirmation for consequential actions and retain an audit trail.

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
- Do not add credentials, real device identifiers, or production endpoints to the repository.
- Do not invent vendor API endpoints, protocol details, metrics, or control capabilities. Mark unknowns and ask for device/API documentation when needed.
- Avoid introducing infrastructure or dependencies until a concrete requirement calls for them.
- Keep this document aligned with decisions actually adopted; label proposals as proposals until selected.

## Open architecture decisions

- Exact EcoFlow models and their supported local/cloud integration methods.
- Whether the first deployment is Raspberry Pi, Windows, or both, and how the agent is installed and updated.
- Hosted database/provider, authentication provider, and data retention needs.
- Whether cloud and UI use one Next.js app or a separate API service.
- Number of sites/agents/users and expected telemetry volume.
- Which control actions are in scope and what confirmation/authorization each requires.
- Offline buffering duration, alerting requirements, and remote support expectations.

Update these decisions as the project progresses. Do not block the initial read-only EcoFlow prototype on choices that can safely remain configurable.

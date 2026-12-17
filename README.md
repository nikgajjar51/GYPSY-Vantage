# GYPSY Vantage

Read-only, cloud-hosted status dashboard for EcoFlow devices connected to one EcoFlow developer account. The FastAPI service calls EcoFlow's legacy IoT Open API. Credentials stay on the server; the browser receives device status and telemetry only.

## Project layout

```text
app.py                         Vercel entry point
api/
  main.py                      FastAPI setup and static page route
  routes/devices.py            Browser-facing device endpoint
services/ecoflow/
  client.py                    Legacy API signing and HTTP requests
  devices.py                   Device list and response normalization
static/
  index.html                   Application shell
  config/cart-layout.json      Editable EcoFlow-name-to-cart mapping
  css/status.css               Responsive dashboard styling
  js/api.js                    Browser API/config loading
  js/app.js                    Hash routing and app lifecycle
  js/cart-model.js             Cart assignment and telemetry formatting
  js/views.js                  Overview, cart, and EcoFlow page rendering
docs/windows-local-agent.md    Proposed Windows agent and cloud ingestion plan
```

Keep EcoFlow signing and HTTP behavior in `services/ecoflow/client.py`, account response normalization in `services/ecoflow/devices.py`, cart aliases in `static/config/cart-layout.json`, and page rendering in the separated browser modules.

## Configure and run

Set these environment variables in Vercel under **Project Settings → Environment Variables**:

| Variable | Required | Value |
| --- | --- | --- |
| `ECOFLOW_ACCESS_KEY` | Yes | Legacy EcoFlow developer Access Key |
| `ECOFLOW_SECRET_KEY` | Yes | Matching Secret Key |
| `ECOFLOW_API_HOST` | No | `api.ecoflow.com` (default) or `api-e.ecoflow.com` for EU-issued keys |

Set credentials in the deployment environment you use (Preview or Production), then redeploy. Never commit keys or put them in browser code. This dashboard currently has no login, so anyone with its URL can see device telemetry.

For local development, install `requirements.txt`, set the same variables in the shell, then run `python -m uvicorn app:app --reload` and open `http://127.0.0.1:8000`. Do not open `static/index.html` directly: API requests require the FastAPI server. Do not commit a real `.env` file.

## Current interface

- The home page shows four primary carts, grouped as Sound A/B and Video A/B.
- Each cart summary shows overall EcoFlow state, remaining runtime when present, output power, and battery percentage. Selecting a cart opens tabs for EcoFlow and that cart's equipment slots.
- Cart detail pages include inventory slots and tabs: each Sound cart has six Lectrosonics DSQD slots and one UniFi switch; each Video cart has one Opengear frame and one Duoscope monitor. Shared pages list two AJA routers (DIT and VTR) and the Leader/OUT monitors by room.
- Non-EcoFlow equipment is inventory-only for now. Its cards show that live integration is not connected, and control buttons are disabled; exact models and supported interfaces must be verified before adding live status or controls.
- The EcoFlow page lists every device returned by the account API.
- Comms Cart and Loader devices appear in the collapsed home-page section only while offline.
- Cart assignments use exact account device names and configured prefixes in `static/config/cart-layout.json`. The starter aliases are assumptions; edit them to match the names shown in your EcoFlow account.
- The UI displays a metric only when a configured payload key is present. Field aliases still need validation against actual DELTA 2 Max and DELTA 3 responses.
- Manual refresh only. No controls, history storage, background polling, local Windows agent, or login yet.

The planned Windows agent and its cloud/database prerequisites are described in `docs/windows-local-agent.md`.

## API

- `GET /` — dashboard.
- `GET /api/devices` — account device list, latest telemetry, and check time.

The current endpoints use EcoFlow's legacy signed API. V3 credentials and endpoints are a separate integration path.

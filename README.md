# GYPSY Vantage

A read only EcoFlow status page for devices linked to one EcoFlow developer account. The FastAPI server calls EcoFlow's legacy IoT Open API; the browser never receives EcoFlow API keys. The page lists all devices returned by the account's device-list endpoint and attempts to load telemetry for each one.

## Project layout

```text
app.py                         Vercel entry point
api/
  main.py                      FastAPI app and page routes
  dependencies.py              Dashboard authentication
  routes/devices.py            Browser-facing device endpoint
services/ecoflow/
  client.py                    Legacy API signing and HTTP requests
  devices.py                   Device list and response normalization
static/
  index.html                   Page structure
  css/status.css               Page styling
  js/status.js                 Fetching and rendering
```

Keep provider signing in `services/ecoflow/client.py`, provider response handling in `services/ecoflow/devices.py`, and browser behavior in `static/js/status.js`. Add device-specific metric aliases only after checking the actual quota payload for that model.

## Configure

Set these environment variables in Vercel under **Project Settings → Environment Variables**:

| Variable | Required | Value |
| --- | --- | --- |
| `ECOFLOW_ACCESS_KEY` | Yes | Legacy EcoFlow developer Access Key |
| `ECOFLOW_SECRET_KEY` | Yes | Matching Secret Key |
| `ECOFLOW_API_HOST` | No | `api.ecoflow.com` (default) or `api-e.ecoflow.com` for EU-issued keys |
| `DASHBOARD_PASSWORD` | Yes | A strong password for the status page |
| `DASHBOARD_USERNAME` | No | Login name; defaults to `vantage` |

Redeploy after setting variables. Open the deployment over HTTPS; the browser will prompt for the dashboard username and password. The same authentication protects the JSON API route. Never commit real EcoFlow keys or put them in browser code.

For local development, install `requirements.txt`, set the same variables in the shell, then run `python -m uvicorn app:app --reload` and open `http://127.0.0.1:8000`. Do not open `static/index.html` directly: its API request needs the FastAPI server. Do not create or commit a real `.env` file.

## Current scope

- Lists all EcoFlow devices linked to the API key.
- Shows the API-reported online/offline status and serial suffix.
- Reads each device's latest quota payload and displays common battery, input, output, and solar readings when the payload has a recognized field.
- Manual refresh only. No device controls, history storage, or background polling.
- Unknown device metric names are not guessed; those devices remain listed and show a note until their telemetry fields are mapped.

## API

- `GET /` — password protected status page.
- `GET /api/devices` — password protected device list with current telemetry and check time.

The device endpoints use the account's legacy signed API. EcoFlow V3 credentials and V3 endpoints are a separate integration path.

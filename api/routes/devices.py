"""Authenticated dashboard endpoints for EcoFlow device status."""

from datetime import datetime, timezone

from fastapi import APIRouter, Depends, HTTPException, Response
from fastapi.security import HTTPBasicCredentials

from api.dependencies import require_dashboard_auth
from services.ecoflow.devices import fetch_account_devices


router = APIRouter(prefix="/api", tags=["dashboard"])


@router.get("/devices")
def get_devices(
    response: Response,
    _credentials: HTTPBasicCredentials = Depends(require_dashboard_auth),
):
    """Return every account device with its latest available telemetry."""
    # EcoFlow readings are operational data; prevent browsers and proxies caching them.
    response.headers["Cache-Control"] = "private, no-store"
    try:
        devices = fetch_account_devices()
    except RuntimeError as exc:
        raise HTTPException(status_code=502, detail=str(exc)) from None

    return {
        "devices": devices,
        "checkedAt": datetime.now(timezone.utc).isoformat(),
    }

"""FastAPI application setup and browser-facing static page routes."""

from pathlib import Path

from fastapi import Depends, FastAPI
from fastapi.responses import FileResponse
from fastapi.security import HTTPBasicCredentials
from fastapi.staticfiles import StaticFiles

from api.dependencies import require_dashboard_auth
from api.routes.devices import router as devices_router


_PROJECT_ROOT = Path(__file__).resolve().parents[1]
_STATIC_DIR = _PROJECT_ROOT / "static"

app = FastAPI(title="GYPSY Vantage")
app.include_router(devices_router)

# Static assets contain presentation code only. The HTML and JSON data route
# remain behind the dashboard login.
app.mount("/static", StaticFiles(directory=_STATIC_DIR), name="static")


@app.get("/", include_in_schema=False)
def status_page(
    _credentials: HTTPBasicCredentials = Depends(require_dashboard_auth),
):
    """Serve the authenticated status interface without allowing caching."""
    return FileResponse(
        _STATIC_DIR / "index.html",
        headers={
            "Cache-Control": "private, no-store",
            "X-Content-Type-Options": "nosniff",
        },
    )

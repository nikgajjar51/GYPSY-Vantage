"""FastAPI application setup and browser-facing static page routes."""

from pathlib import Path

from fastapi import FastAPI
from fastapi.responses import FileResponse
from fastapi.staticfiles import StaticFiles

from api.routes.devices import router as devices_router


_PROJECT_ROOT = Path(__file__).resolve().parents[1]
_STATIC_DIR = _PROJECT_ROOT / "static"

app = FastAPI(title="GYPSY Vantage")
app.include_router(devices_router)

# Static assets contain presentation code only; EcoFlow credentials stay in the
# server-side integration and are never sent to the browser.
app.mount("/static", StaticFiles(directory=_STATIC_DIR), name="static")


@app.get("/", include_in_schema=False)
def status_page():
    """Serve the status interface without allowing caches to retain it."""
    return FileResponse(
        _STATIC_DIR / "index.html",
        headers={
            "Cache-Control": "private, no-store",
            "X-Content-Type-Options": "nosniff",
        },
    )

"""Signed, read-only HTTP client for EcoFlow's legacy IoT Open API."""

import hashlib
import hmac
import json
import os
import secrets
import time
from urllib.error import HTTPError, URLError
from urllib.parse import urlencode
from urllib.request import Request, urlopen


_ALLOWED_HOSTS = {"api.ecoflow.com", "api-e.ecoflow.com"}
_REQUEST_TIMEOUT_SECONDS = 8


class EcoFlowApiError(RuntimeError):
    """A safe-to-display API error with no request credentials attached."""


def _credentials() -> tuple[str, str, str]:
    """Load credentials and the allowed regional API host from server config."""
    access_key = os.getenv("ECOFLOW_ACCESS_KEY", "").strip()
    secret_key = os.getenv("ECOFLOW_SECRET_KEY", "").strip()
    if not access_key or not secret_key:
        raise EcoFlowApiError("EcoFlow API keys are not configured on the server.")

    host = os.getenv("ECOFLOW_API_HOST", "api.ecoflow.com").strip().lower()
    host = host.removeprefix("https://").removeprefix("http://").rstrip("/")
    if host not in _ALLOWED_HOSTS:
        raise EcoFlowApiError(
            "ECOFLOW_API_HOST must be api.ecoflow.com or api-e.ecoflow.com."
        )
    return access_key, secret_key, f"https://{host}"


def _sign_request(
    path: str,
    params: dict[str, str],
    access_key: str,
    secret_key: str,
):
    """Build URL and headers using the legacy API's HMAC signing format.

    The legacy API signs sorted query fields followed by sorted authentication
    fields. The raw secret key is used only as the HMAC key and is never returned.
    """
    nonce = str(secrets.randbelow(900_000) + 100_000)
    timestamp = str(int(time.time() * 1000))

    query_fields = [f"{key}={params[key]}" for key in sorted(params)]
    auth_fields = [
        f"accessKey={access_key}",
        f"nonce={nonce}",
        f"timestamp={timestamp}",
    ]
    canonical_text = "&".join(query_fields + auth_fields)
    signature = hmac.new(
        secret_key.encode("utf-8"),
        canonical_text.encode("utf-8"),
        hashlib.sha256,
    ).hexdigest()

    url = f"{path}?{urlencode(params)}" if params else path
    headers = {
        "accessKey": access_key,
        "nonce": nonce,
        "timestamp": timestamp,
        "sign": signature,
        "Accept": "application/json",
    }
    return url, headers


def signed_get(path: str, params: dict[str, str] | None = None):
    """Make one signed GET and return its `data` field."""
    access_key, secret_key, base_url = _credentials()
    url, headers = _sign_request(path, params or {}, access_key, secret_key)
    request = Request(f"{base_url}{url}", headers=headers, method="GET")

    try:
        with urlopen(request, timeout=_REQUEST_TIMEOUT_SECONDS) as response:
            payload = json.loads(response.read().decode("utf-8"))
    except HTTPError as exc:
        raise EcoFlowApiError(f"EcoFlow API returned HTTP {exc.code}.") from None
    except (URLError, TimeoutError):
        raise EcoFlowApiError("Could not reach the EcoFlow API.") from None
    except (UnicodeDecodeError, json.JSONDecodeError):
        raise EcoFlowApiError("EcoFlow returned an unreadable response.") from None

    if not isinstance(payload, dict):
        raise EcoFlowApiError("EcoFlow returned an unexpected response.")
    if str(payload.get("code", "0")) != "0":
        raise EcoFlowApiError(
            f"EcoFlow API returned error code {payload.get('code', 'unknown')}."
        )
    return payload.get("data")

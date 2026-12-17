"""Account-device retrieval and safe normalization for the dashboard."""

from concurrent.futures import ThreadPoolExecutor, as_completed

from services.ecoflow.client import EcoFlowApiError, signed_get


_DEVICE_LIST_PATH = "/iot-open/sign/device/list"
_DEVICE_TELEMETRY_PATH = "/iot-open/sign/device/quota/all"
_MAX_PARALLEL_DEVICE_READS = 8


def _normalize_device(device: dict) -> dict:
    """Fetch one device's readings while retaining its account-list status."""
    serial = str(device.get("sn", ""))
    online_value = device.get("online")
    online = str(online_value).lower() in {"1", "true", "online"}
    result = {
        # Keep the account's exact name separate from the friendly fallback label.
        "accountName": device.get("deviceName") or "",
        "name": device.get("deviceName") or device.get("productName") or "EcoFlow device",
        "model": device.get("productName") or device.get("deviceType") or "EcoFlow",
        # The page only needs a recognizable suffix; keep full serials server-side.
        "serialSuffix": serial[-5:] if serial else "",
        "online": online,
        "telemetry": {},
        "telemetryError": None,
    }

    if not serial:
        result["telemetryError"] = "This device record has no serial number."
        return result

    try:
        telemetry = signed_get(_DEVICE_TELEMETRY_PATH, {"sn": serial})
    except EcoFlowApiError as exc:
        # Keep one failed device from hiding the rest of the account's list.
        result["telemetryError"] = str(exc)
    else:
        result["telemetry"] = telemetry if isinstance(telemetry, dict) else {}
    return result


def fetch_account_devices() -> list[dict]:
    """List all devices bound to the API account, then read them in parallel."""
    raw_devices = signed_get(_DEVICE_LIST_PATH)
    if not isinstance(raw_devices, list):
        raise EcoFlowApiError("EcoFlow returned an unexpected device list.")

    # Preserve the API's account-list order while doing independent telemetry
    # requests concurrently. The worker cap avoids an unbounded request burst.
    results = [None] * len(raw_devices)
    with ThreadPoolExecutor(max_workers=_MAX_PARALLEL_DEVICE_READS) as pool:
        indexed_futures = {
            pool.submit(_normalize_device, device): index
            for index, device in enumerate(raw_devices)
            if isinstance(device, dict)
        }
        for future in as_completed(indexed_futures):
            index = indexed_futures[future]
            try:
                results[index] = future.result()
            except Exception:
                # An unexpected per-device failure should not drop other devices.
                results[index] = {
                    "name": "EcoFlow device",
                    "model": "EcoFlow",
                    "serialSuffix": "",
                    "online": False,
                    "telemetry": {},
                    "telemetryError": "Could not read this device.",
                }
    return [device for device in results if device is not None]

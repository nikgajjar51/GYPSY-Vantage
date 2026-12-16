/* Browser entry point: request the account snapshot and render device cards. */
const deviceRoot = document.querySelector("#devices");
const message = document.querySelector("#message");
const summary = document.querySelector("#summary");
const refreshButton = document.querySelector("#refresh");

// These are known legacy quota aliases. Unknown model fields are left blank
// until the device payload is inspected and a correct mapping is added here.
const metricMappings = [
  ["Battery", ["bms_emsStatus.f32LcdShowSoc", "bms_emsStatus.lcdShowSoc", "bms_bmsStatus.f32ShowSoc", "bms_bmsStatus.soc", "pd.soc", "cmsBattSoc"], "%"],
  ["Input", ["pd.wattsInSum", "powInSumW", "inv.inputWatts"], "W"],
  ["Output", ["pd.wattsOutSum", "powOutSumW", "inv.outputWatts"], "W"],
  ["Solar", ["pd.pv1ChargeWatts", "mppt.inWatts", "mppt.pv2InWatts"], "W"],
];

/** Return the first finite numeric reading among documented aliases. */
function findMetricValue(telemetry, aliases) {
  for (const key of aliases) {
    const value = telemetry?.[key];
    if (value !== undefined && value !== null && value !== "" && Number.isFinite(Number(value))) {
      return Number(value);
    }
  }
  return null;
}

/** Build metric DOM nodes with textContent so API values cannot inject markup. */
function appendMetric(container, label, value, unit) {
  if (value === null) return;

  const cell = document.createElement("div");
  cell.className = "metric";
  const name = document.createElement("div");
  name.className = "metric__label";
  name.textContent = label;
  const reading = document.createElement("div");
  reading.className = "metric__value";
  reading.textContent = `${Number(value.toFixed(1))} ${unit}`;
  cell.append(name, reading);
  container.append(cell);
}

/** Render one normalized API response as a device card. */
function createDeviceCard(device, checkedAt) {
  const card = document.createElement("article");
  card.className = "device-card";

  const header = document.createElement("div");
  header.className = "device-card__header";
  const identity = document.createElement("div");
  const name = document.createElement("h2");
  name.className = "device-card__name";
  name.textContent = device.name;
  const model = document.createElement("div");
  model.className = "device-card__model";
  model.textContent = device.model;
  identity.append(name, model);

  const status = document.createElement("span");
  status.className = `status-badge ${device.online ? "status-badge--online" : "status-badge--offline"}`;
  status.textContent = device.online ? "Online" : "Offline";
  header.append(identity, status);
  card.append(header);

  const metrics = document.createElement("div");
  metrics.className = "metric-grid";
  for (const [label, aliases, unit] of metricMappings) {
    appendMetric(metrics, label, findMetricValue(device.telemetry, aliases), unit);
  }
  if (!metrics.childElementCount) {
    const hint = document.createElement("div");
    hint.className = "metric-grid__empty";
    hint.textContent = device.telemetryError
      ? "Live readings unavailable"
      : "No mapped readings for this model yet";
    metrics.append(hint);
  }
  card.append(metrics);

  if (device.telemetryError) {
    const error = document.createElement("p");
    error.className = "device-card__error";
    error.textContent = device.telemetryError;
    card.append(error);
  }

  const metadata = document.createElement("div");
  metadata.className = "device-card__meta";
  const serial = document.createElement("span");
  serial.textContent = device.serialSuffix ? `Serial •••${device.serialSuffix}` : "Serial unavailable";
  const freshness = document.createElement("span");
  const checkedTime = new Date(checkedAt).toLocaleTimeString([], { hour: "numeric", minute: "2-digit" });
  freshness.textContent = `Checked ${checkedTime}`;
  metadata.append(serial, freshness);
  card.append(metadata);
  return card;
}

/** Convert HTTP and browser-network failures into useful on-page messages. */
async function getSnapshot() {
  let response;
  try {
    response = await fetch("/api/devices", { cache: "no-store", credentials: "same-origin" });
  } catch {
    throw new Error("Could not reach /api/devices. The deployment may be serving an old page or the API function may have failed to start.");
  }

  let payload;
  try {
    payload = await response.json();
  } catch {
    throw new Error(`Dashboard API returned an unreadable response (HTTP ${response.status}).`);
  }
  if (!response.ok) {
    if (response.status === 401) throw new Error("Sign-in expired. Reload the page and sign in again.");
    throw new Error(payload.detail || `Dashboard API request failed (HTTP ${response.status}).`);
  }
  return payload;
}

/** Fetch one fresh snapshot and update the visible account summary. */
async function refreshDevices() {
  refreshButton.disabled = true;
  refreshButton.textContent = "Refreshing…";
  message.hidden = false;
  message.className = "message";
  message.textContent = "Loading EcoFlow devices…";

  try {
    const snapshot = await getSnapshot();
    deviceRoot.replaceChildren();
    for (const device of snapshot.devices) {
      deviceRoot.append(createDeviceCard(device, snapshot.checkedAt));
    }

    if (snapshot.devices.length === 0) {
      summary.hidden = true;
      message.textContent = "No EcoFlow devices are linked to this account.";
      return;
    }

    message.hidden = true;
    const onlineCount = snapshot.devices.filter((device) => device.online).length;
    const counts = [
      ["Devices", snapshot.devices.length],
      ["Online", onlineCount],
      ["Offline", snapshot.devices.length - onlineCount],
    ];
    summary.replaceChildren(...counts.map(([label, value]) => {
      const item = document.createElement("span");
      item.className = "summary-item";
      const number = document.createElement("strong");
      number.textContent = value;
      item.append(number, document.createTextNode(` ${label}`));
      return item;
    }));
    summary.hidden = false;
  } catch (error) {
    deviceRoot.replaceChildren();
    summary.hidden = true;
    message.hidden = false;
    message.className = "message message--error";
    message.textContent = error.message;
  } finally {
    refreshButton.disabled = false;
    refreshButton.textContent = "Refresh";
  }
}

refreshButton.addEventListener("click", refreshDevices);
refreshDevices();

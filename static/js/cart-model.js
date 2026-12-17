/* Cart rules and model-specific readings live outside page rendering code. */
const METRICS = {
  battery: {
    label: "Battery",
    unit: "%",
    keys: [
      "bms_emsStatus.f32LcdShowSoc",
      "bms_emsStatus.lcdShowSoc",
      "bms_bmsStatus.f32ShowSoc",
      "bms_bmsStatus.soc",
      "pd.soc",
      "cmsBattSoc",
    ],
  },
  input: {
    label: "Power in",
    unit: "W",
    keys: ["pd.wattsInSum", "powInSumW", "inv.inputWatts"],
  },
  output: {
    label: "Power out",
    unit: "W",
    keys: ["pd.wattsOutSum", "powOutSumW", "inv.outputWatts"],
  },
  runtime: {
    label: "Remaining runtime",
    unit: "min",
    keys: ["pd.remainTime", "cms_dsg_rem_time", "bms_emsStatus.dsgRemainTime"],
  },
  solar: {
    label: "Solar in",
    unit: "W",
    keys: ["pd.pv1ChargeWatts", "mppt.inWatts", "mppt.pv2InWatts"],
  },
};

function normalizeName(value) {
  return String(value || "").trim().replace(/\s+/g, " ").toLocaleLowerCase();
}

/** Match only account device names or configured prefixes; never guess by model. */
export function devicesForCart(cart, devices) {
  const names = new Set((cart.ecoFlowNames || []).map(normalizeName));
  const prefixes = (cart.ecoFlowNamePrefixes || []).map(normalizeName);
  return devices.filter((device) => {
    const name = normalizeName(device.accountName || device.name);
    return names.has(name) || prefixes.some((prefix) => name.startsWith(prefix));
  });
}

function getMetric(device, metricId) {
  const spec = METRICS[metricId];
  if (!device || !device.online || device.telemetryError) return null;
  for (const key of spec.keys) {
    const rawValue = device.telemetry?.[key];
    if (rawValue === undefined || rawValue === null || rawValue === "") continue;
    const value = Number(rawValue);
    if (Number.isFinite(value)) return value;
  }
  return null;
}

export function metricSpec(metricId) {
  return METRICS[metricId];
}

export function metricValue(device, metricId) {
  return getMetric(device, metricId);
}

export function formatReading(value, metricId) {
  if (value === null) return "—";
  const spec = METRICS[metricId];
  if (metricId === "runtime") {
    // Negative EcoFlow runtime values are sentinels, not a useful duration.
    if (value < 0) return "—";
    const minutes = Math.round(value);
    const hours = Math.floor(minutes / 60);
    const remainder = minutes % 60;
    if (hours === 0) return `${remainder} min`;
    if (remainder === 0) return `${hours} hr`;
    return `${hours} hr ${remainder} min`;
  }
  const rounded = Number(value.toFixed(1));
  return `${rounded} ${spec.unit}`;
}

/** Derive a plain operational summary from online status and live power readings. */
export function deviceState(device) {
  if (!device.online) return { label: "Offline", tone: "offline" };
  if (device.telemetryError) return { label: "Readings unavailable", tone: "warning" };
  const input = getMetric(device, "input");
  const output = getMetric(device, "output");
  if (input !== null && input > 0 && output !== null && output > 0) {
    return { label: "Charging + output", tone: "active" };
  }
  if (output !== null && output > 0) return { label: "Powering loads", tone: "active" };
  if (input !== null && input > 0) return { label: "Charging", tone: "charging" };
  if (input === 0 && output === 0) return { label: "Idle", tone: "online" };
  return { label: "Online", tone: "online" };
}

export function timeLabel(isoTime) {
  if (!isoTime) return "Time unavailable";
  return new Date(isoTime).toLocaleTimeString([], { hour: "numeric", minute: "2-digit" });
}

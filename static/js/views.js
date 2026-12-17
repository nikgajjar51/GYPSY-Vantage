/* Presentation helpers create separate overview, cart, and EcoFlow views. */
import { deviceState, devicesForCart, formatReading, metricSpec, metricValue, runtimeReading, timeLabel } from "./cart-model.js";

export function escapeHtml(value) {
  return String(value ?? "").replace(/[&<>"']/g, (character) => ({
    "&": "&amp;",
    "<": "&lt;",
    ">": "&gt;",
    '"': "&quot;",
    "'": "&#39;",
  })[character]);
}

function statusPill(device) {
  const state = deviceState(device);
  return `<span class="state-pill state-pill--${state.tone}"><span class="state-pill__dot"></span>${escapeHtml(state.label)}</span>`;
}

function puckMetric(device, metricId, compact = false) {
  const spec = metricSpec(metricId);
  const runtime = metricId === "runtime" && device ? runtimeReading(device) : null;
  const label = runtime?.label || spec.label;
  const value = runtime?.value || formatReading(metricValue(device, metricId), metricId);
  return `<div class="puck-metric${compact ? " puck-metric--compact" : ""}">
    <span class="puck-metric__label">${escapeHtml(label)}</span>
    <strong class="puck-metric__value">${escapeHtml(value)}</strong>
  </div>`;
}

function devicePuck(cart, device) {
  return `<a class="cart-puck" href="#/cart/${encodeURIComponent(cart.id)}">
    <div class="cart-puck__topline"><span class="cart-puck__category">${escapeHtml(cart.category)} · ${escapeHtml(cart.slot)}</span><span class="cart-puck__arrow" aria-hidden="true">↗</span></div>
    <h3 class="cart-puck__name">${escapeHtml(cart.name)}</h3>
    <div class="cart-puck__status">${statusPill(device)}</div>
    <div class="cart-puck__metrics">${puckMetric(device, "runtime", true)}${puckMetric(device, "output", true)}${puckMetric(device, "battery", true)}</div>
    <div class="cart-puck__device">${escapeHtml(device.name)}</div>
  </a>`;
}

function unmatchedPuck(cart) {
  return `<a class="cart-puck cart-puck--empty" href="#/cart/${encodeURIComponent(cart.id)}">
    <div class="cart-puck__topline"><span class="cart-puck__category">${escapeHtml(cart.category)} · ${escapeHtml(cart.slot)}</span><span class="cart-puck__arrow" aria-hidden="true">↗</span></div>
    <h3 class="cart-puck__name">${escapeHtml(cart.name)}</h3>
    <div class="cart-puck__status"><span class="state-pill state-pill--unknown"><span class="state-pill__dot"></span>Awaiting EcoFlow match</span></div>
    <div class="cart-puck__metrics">${["runtime", "output", "battery"].map((id) => puckMetric(null, id, true)).join("")}</div>
    <div class="cart-puck__device">Edit device-name matches in cart-layout.json</div>
  </a>`;
}

function cartPuck(cart, devices) {
  const matched = devicesForCart(cart, devices);
  return matched[0] ? devicePuck(cart, matched[0]) : unmatchedPuck(cart);
}

function offlineEquipment(layout, devices) {
  const groups = layout.offlineOnlyCarts.map((cart) => ({
    cart,
    devices: devicesForCart(cart, devices).filter((device) => !device.online),
  })).filter((group) => group.devices.length);

  if (!groups.length) return "";
  const count = groups.reduce((total, group) => total + group.devices.length, 0);
  return `<details class="offline-drawer">
    <summary><span><span class="offline-drawer__icon">!</span>Offline equipment</span><span class="offline-drawer__count">${count}</span></summary>
    <div class="offline-drawer__content">${groups.map(({ cart, devices: offlineDevices }) => `
      <section class="offline-group"><h3>${escapeHtml(cart.name)}</h3>
        ${offlineDevices.map((device) => `<div class="offline-row"><div><strong>${escapeHtml(device.name)}</strong><small>${escapeHtml(device.model)} · •••${escapeHtml(device.serialSuffix)}</small></div>${statusPill(device)}</div>`).join("")}
      </section>`).join("")}
    </div>
  </details>`;
}

export function overviewView(layout, snapshot) {
  const devices = snapshot.devices || [];
  const onlineCount = devices.filter((device) => device.online).length;
  const cartGroups = ["Sound", "Video"].map((category) => {
    const carts = layout.primaryCarts.filter((cart) => cart.category === category);
    return `<section class="cart-category"><div class="section-heading"><div><span class="section-heading__eyebrow">${category === "Sound" ? "Audio systems" : "Picture systems"}</span><h2>${category}</h2></div><span class="section-heading__count">${carts.length} carts</span></div><div class="puck-grid">${carts.map((cart) => cartPuck(cart, devices)).join("")}</div></section>`;
  }).join("");

  return `<div class="page-heading"><div><p class="eyebrow">GYPSY Village</p><h1>Cart overview</h1><p class="page-heading__sub">Four primary carts · Live equipment status</p></div>
    <div class="overview-counts"><span><strong>${layout.primaryCarts.length}</strong> carts</span><span><strong>${onlineCount}</strong> EcoFlows online</span><span>Updated ${escapeHtml(timeLabel(snapshot.checkedAt))}</span></div></div>
    ${cartGroups}${offlineEquipment(layout, devices)}`;
}

function detailedDevice(device, checkedAt) {
  const metrics = ["battery", "runtime", "input", "output", "solar"];
  return `<article class="detail-device">
    <div class="detail-device__header"><div><p class="detail-device__eyebrow">EcoFlow power</p><h3>${escapeHtml(device.name)}</h3><p class="detail-device__model">${escapeHtml(device.model)} · Serial •••${escapeHtml(device.serialSuffix)}</p></div>${statusPill(device)}</div>
    <div class="detail-metrics">${metrics.map((metricId) => {
      const runtime = metricId === "runtime" ? runtimeReading(device) : null;
      return `<div class="detail-metric"><span>${escapeHtml(runtime?.label || metricSpec(metricId).label)}</span><strong>${escapeHtml(runtime?.value || formatReading(metricValue(device, metricId), metricId))}</strong></div>`;
    }).join("")}</div>
    ${device.telemetryError ? `<p class="inline-error">${escapeHtml(device.telemetryError)}</p>` : ""}
    <p class="freshness">Last checked ${escapeHtml(timeLabel(checkedAt))}</p>
  </article>`;
}

export function cartDetailView(cart, devices, snapshot) {
  const matched = devicesForCart(cart, devices);
  const ecoFlowSection = matched.length
    ? matched.map((device) => detailedDevice(device, snapshot.checkedAt)).join("")
    : `<div class="empty-card"><span class="empty-card__icon">⌁</span><h3>No EcoFlow match yet</h3><p>Add the exact account device name to this cart in <code>static/config/cart-layout.json</code>.</p></div>`;
  const tabs = ["Overview", "Power", ...new Set((cart.equipment || []).map((item) => item.kind))];
  const tabLabels = { lectrosonics: "Lectrosonics", network: "UniFi", opengear: "Opengear", monitor: "Monitor", router: "Routing" };
  const tabMarks = { overview: "GV", power: "EF", lectrosonics: "L", network: "U", opengear: "OG", monitor: "D", router: "AJA" };
  const tabButtons = tabs.map((tab, index) => {
    const label = tabLabels[tab] || tab;
    const key = tab.toLowerCase();
    return `<button class="detail-tab${index === 0 ? " is-active" : ""}" type="button" role="tab" aria-selected="${index === 0}" data-system-tab="${escapeHtml(key)}"><span class="brand-logo brand-logo--${escapeHtml(key)}" aria-hidden="true">${tabMarks[key] || escapeHtml(label.slice(0, 2))}</span><span>${escapeHtml(label)}</span></button>`;
  }).join("");
  const equipmentPanels = (cart.equipment || []).map((item) => equipmentPanel(item)).join("");
  return `<div class="page-heading"><div><p class="eyebrow">${escapeHtml(cart.category)} cart · Slot ${escapeHtml(cart.slot)}</p><h1>${escapeHtml(cart.name)}</h1><p class="page-heading__sub">Equipment and connection status for this cart</p></div><span class="page-tag">Cart detail</span></div>
    <section class="detail-section cart-systems"><div class="detail-tabs" role="tablist" aria-label="${escapeHtml(cart.name)} systems">${tabButtons}</div>
      <div class="detail-tab-panel is-visible" data-system-panel="overview"><div class="cart-equipment-grid">${(cart.equipment || []).map((item) => equipmentCard(item)).join("")}</div></div>
      <div class="detail-tab-panel" data-system-panel="power"><div class="section-heading"><div><span class="section-heading__eyebrow">Power system</span><h2>EcoFlow</h2></div></div>${ecoFlowSection}</div>
      ${equipmentPanels}</section>`;
}

/** Render one inventory slot that opens its matching equipment tab. */
function equipmentCard(item) {
  const count = item.quantity > 1 ? `${item.quantity} units` : "1 unit";
  return `<button class="equipment-slot" type="button" data-system-tab="${escapeHtml(item.kind)}"><span class="equipment-slot__icon">${escapeHtml(item.kind.slice(0, 1).toUpperCase())}</span><span class="equipment-slot__body"><strong>${escapeHtml(item.name)}</strong><small>${count} · Status integration pending</small></span><span class="equipment-slot__arrow" aria-hidden="true">↗</span></button>`;
}

/** Render individual placeholder cards without implying a live device connection. */
function equipmentPanel(item) {
  const units = Array.from({ length: item.quantity }, (_, index) => {
    const title = item.quantity > 1 ? `${item.name} ${index + 1}` : item.name;
    return `<article class="device-slot"><div class="device-slot__top"><span class="device-slot__icon">${escapeHtml(item.kind.slice(0, 1).toUpperCase())}</span><span class="state-pill state-pill--unknown"><span class="state-pill__dot"></span>Not connected</span></div><h3>${escapeHtml(title)}</h3><p>Model recorded · Live status integration not configured</p><button class="slot-action" type="button" disabled>Controls unavailable</button></article>`;
  }).join("");
  return `<div class="detail-tab-panel" data-system-panel="${escapeHtml(item.kind)}"><div class="section-heading"><div><span class="section-heading__eyebrow">Equipment slots</span><h2>${escapeHtml(item.name)}</h2></div><span class="section-heading__count">${item.quantity} ${item.quantity === 1 ? "device" : "devices"}</span></div><div class="device-slot-grid">${units}</div></div>`;
}

/** Show shared equipment separately from cart-owned equipment. */
export function sharedSystemsView(layout) {
  const systems = layout.sharedSystems || [];
  return `<div class="page-heading"><div><p class="eyebrow">Shared video systems</p><h1>AJA routers</h1><p class="page-heading__sub">Shared routing equipment inventory and status framework</p></div><span class="page-tag">${systems.length} locations</span></div>
    <div class="device-slot-grid">${systems.map((system) => `<article class="device-slot"><div class="device-slot__top"><span class="device-slot__icon">A</span><span class="state-pill state-pill--unknown"><span class="state-pill__dot"></span>Not connected</span></div><h3>${escapeHtml(system.location)} · ${escapeHtml(system.name)}</h3><p>Inventory slot recorded · Live status integration not configured</p><button class="slot-action" type="button" disabled>Controls unavailable</button></article>`).join("")}</div>`;
}

/** Show the monitor inventory by room, keeping the cart Duoscopes on their carts. */
export function monitorSystemsView(layout) {
  const systems = layout.monitorSystems || [];
  return `<div class="page-heading"><div><p class="eyebrow">Video monitoring</p><h1>Monitors</h1><p class="page-heading__sub">Shared monitor inventory by production location</p></div><span class="page-tag">${systems.reduce((sum, item) => sum + item.quantity, 0)} units</span></div>
    <div class="device-slot-grid">${systems.map((system) => Array.from({ length: system.quantity }, (_, index) => `<article class="device-slot"><div class="device-slot__top"><span class="device-slot__icon">M</span><span class="state-pill state-pill--unknown"><span class="state-pill__dot"></span>Not connected</span></div><h3>${escapeHtml(system.location)} · ${escapeHtml(system.name)}${system.quantity > 1 ? ` ${index + 1}` : ""}</h3><p>Inventory slot recorded · Live status integration not configured</p><button class="slot-action" type="button" disabled>Controls unavailable</button></article>`).join("")).join("")}</div>`;
}

function ecoFlowDeviceCard(device, checkedAt, assignedCart) {
  const runtime = runtimeReading(device);
  return `<article class="equipment-card"><div class="equipment-card__header"><div><p class="detail-device__eyebrow">${escapeHtml(device.model)}</p><h3>${escapeHtml(device.name)}</h3></div>${statusPill(device)}</div>
    <div class="equipment-card__readings">${["battery", "runtime", "input", "output"].map((metricId) => `<span><small>${escapeHtml(metricId === "runtime" ? runtime.label : metricSpec(metricId).label)}</small><strong>${escapeHtml(metricId === "runtime" ? runtime.value : formatReading(metricValue(device, metricId), metricId))}</strong></span>`).join("")}</div>
    <div class="equipment-card__footer"><span>Serial •••${escapeHtml(device.serialSuffix)}</span><span>${assignedCart ? `Assigned · ${escapeHtml(assignedCart)}` : "Unassigned"}</span><span>Checked ${escapeHtml(timeLabel(checkedAt))}</span></div>
    ${device.telemetryError ? `<p class="inline-error">${escapeHtml(device.telemetryError)}</p>` : ""}</article>`;
}

export function ecoFlowView(layout, snapshot) {
  const devices = snapshot.devices || [];
  const assignment = new Map();
  for (const cart of [...layout.primaryCarts, ...layout.offlineOnlyCarts]) {
    for (const device of devicesForCart(cart, devices)) assignment.set(device, cart.name);
  }
  const cards = devices.map((device) => ecoFlowDeviceCard(device, snapshot.checkedAt, assignment.get(device))).join("");
  return `<div class="page-heading"><div><p class="eyebrow">Power systems</p><h1>EcoFlow</h1><p class="page-heading__sub">Every EcoFlow device linked to the account</p></div><div class="overview-counts"><span><strong>${devices.length}</strong> devices</span><span>Updated ${escapeHtml(timeLabel(snapshot.checkedAt))}</span></div></div>
    ${devices.length ? `<div class="equipment-list">${cards}</div>` : `<div class="empty-card"><h3>No EcoFlow devices found</h3><p>Check that the developer keys belong to the account holding the devices.</p></div>`}`;
}

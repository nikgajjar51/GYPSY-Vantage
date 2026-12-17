/* Presentation helpers create separate overview, cart, and EcoFlow views. */
import { deviceState, devicesForCart, formatReading, metricSpec, metricValue, timeLabel } from "./cart-model.js";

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
  const value = formatReading(metricValue(device, metricId), metricId);
  return `<div class="puck-metric${compact ? " puck-metric--compact" : ""}">
    <span class="puck-metric__label">${escapeHtml(spec.label)}</span>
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
    <div class="detail-metrics">${metrics.map((metricId) => `<div class="detail-metric"><span>${escapeHtml(metricSpec(metricId).label)}</span><strong>${escapeHtml(formatReading(metricValue(device, metricId), metricId))}</strong></div>`).join("")}</div>
    ${device.telemetryError ? `<p class="inline-error">${escapeHtml(device.telemetryError)}</p>` : ""}
    <p class="freshness">Last checked ${escapeHtml(timeLabel(checkedAt))}</p>
  </article>`;
}

export function cartDetailView(cart, devices, snapshot) {
  const matched = devicesForCart(cart, devices);
  const ecoFlowSection = matched.length
    ? matched.map((device) => detailedDevice(device, snapshot.checkedAt)).join("")
    : `<div class="empty-card"><span class="empty-card__icon">⌁</span><h3>No EcoFlow match yet</h3><p>Add the exact account device name to this cart in <code>static/config/cart-layout.json</code>.</p></div>`;

  return `<div class="page-heading"><div><p class="eyebrow">${escapeHtml(cart.category)} cart · Slot ${escapeHtml(cart.slot)}</p><h1>${escapeHtml(cart.name)}</h1><p class="page-heading__sub">Equipment and connection status for this cart</p></div><span class="page-tag">Cart detail</span></div>
    <section class="detail-section"><div class="section-heading"><div><span class="section-heading__eyebrow">Power</span><h2>EcoFlow</h2></div></div>${ecoFlowSection}</section>
    <section class="detail-section"><div class="section-heading"><div><span class="section-heading__eyebrow">Future connections</span><h2>Cart equipment</h2></div></div><div class="future-grid">${futureSystemCard("UniFi", "Network health and connected devices")}${futureSystemCard("Opengear", "Console access and out-of-band status")}</div></section>`;
}

function futureSystemCard(name, description) {
  return `<article class="future-card"><div class="future-card__symbol">${escapeHtml(name === "UniFi" ? "U" : "O")}</div><div><h3>${escapeHtml(name)}</h3><p>${escapeHtml(description)}</p></div><span class="future-card__badge">Not connected</span></article>`;
}

function ecoFlowDeviceCard(device, checkedAt, assignedCart) {
  return `<article class="equipment-card"><div class="equipment-card__header"><div><p class="detail-device__eyebrow">${escapeHtml(device.model)}</p><h3>${escapeHtml(device.name)}</h3></div>${statusPill(device)}</div>
    <div class="equipment-card__readings">${["battery", "runtime", "input", "output"].map((metricId) => `<span><small>${escapeHtml(metricSpec(metricId).label)}</small><strong>${escapeHtml(formatReading(metricValue(device, metricId), metricId))}</strong></span>`).join("")}</div>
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

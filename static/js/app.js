/* Application shell: load shared data, build navigation, and select a view. */
import { loadCartLayout, loadEcoFlowSnapshot } from "./api.js";
import { escapeHtml, overviewView, cartDetailView, ecoFlowView, sharedSystemsView, monitorSystemsView } from "./views.js";

const navRoot = document.querySelector("#sidebar-nav");
const contentRoot = document.querySelector("#page-content");
const breadcrumb = document.querySelector("#breadcrumbs");
const refreshButton = document.querySelector("#refresh");

let cartLayout;
let snapshot;
let loadError = null;

function buildNavigation() {
  const cartLinks = cartLayout.primaryCarts.map((cart) => `
    <a class="nav-link nav-link--cart" data-route="#/cart/${encodeURIComponent(cart.id)}" href="#/cart/${encodeURIComponent(cart.id)}">
      <span class="nav-link__marker">${escapeHtml(cart.slot)}</span><span>${escapeHtml(cart.name)}</span>
    </a>`).join("");

  navRoot.innerHTML = `<a class="nav-link nav-link--overview" data-route="#/" href="#/">
      <span class="nav-link__icon" aria-hidden="true">⌂</span><span>Overview</span>
    </a>
    <p class="nav-section-label">Carts</p>${cartLinks}
    <p class="nav-section-label nav-section-label--lower">Systems</p>
    <a class="nav-link" data-route="#/ecoflow" href="#/ecoflow"><span class="brand-logo brand-logo--power" aria-hidden="true">EF</span><span>EcoFlow</span></a>
    <a class="nav-link" data-route="#/system/aja" href="#/system/aja"><span class="brand-logo brand-logo--router" aria-hidden="true">AJA</span><span>AJA routers</span></a>
    <a class="nav-link" data-route="#/system/monitors" href="#/system/monitors"><span class="brand-logo brand-logo--monitor" aria-hidden="true">D</span><span>Monitors</span></a>`;
}

function currentRoute() {
  const parts = window.location.hash.replace(/^#\/?/, "").split("/").filter(Boolean);
  if (parts[0] === "cart" && parts[1]) return { type: "cart", id: decodeURIComponent(parts[1]) };
  if (parts[0] === "ecoflow") return { type: "ecoflow" };
  if (parts[0] === "system" && parts[1] === "aja") return { type: "aja" };
  if (parts[0] === "system" && parts[1] === "monitors") return { type: "monitors" };
  return { type: "overview" };
}

function setActiveNavigation(route) {
  const activeRoute = route.type === "cart" ? `#/cart/${encodeURIComponent(route.id)}` : route.type === "ecoflow" ? "#/ecoflow" : route.type === "aja" ? "#/system/aja" : route.type === "monitors" ? "#/system/monitors" : "#/";
  navRoot.querySelectorAll("[data-route]").forEach((link) => {
    const active = link.dataset.route === activeRoute;
    link.classList.toggle("is-active", active);
    if (active) link.setAttribute("aria-current", "page");
    else link.removeAttribute("aria-current");
  });
}

function renderError() {
  contentRoot.innerHTML = `<div class="empty-card empty-card--error"><span class="empty-card__icon">!</span><h2>Status page could not load</h2><p>${escapeHtml(loadError)}</p><button class="action-button" id="try-again" type="button">Try again</button></div>`;
  document.querySelector("#try-again").addEventListener("click", refreshData);
}

function renderPage() {
  if (loadError) {
    renderError();
    return;
  }
  if (!cartLayout || !snapshot) {
    contentRoot.innerHTML = `<p class="message">Loading cart status…</p>`;
    return;
  }

  const route = currentRoute();
  setActiveNavigation(route);
  if (route.type === "cart") {
    const cart = cartLayout.primaryCarts.find((item) => item.id === route.id);
    if (!cart) {
      window.location.hash = "#/";
      return;
    }
    breadcrumb.textContent = `Carts / ${cart.name}`;
    contentRoot.innerHTML = cartDetailView(cart, snapshot.devices, snapshot);
  } else if (route.type === "ecoflow") {
    breadcrumb.textContent = "Systems / EcoFlow";
    contentRoot.innerHTML = ecoFlowView(cartLayout, snapshot);
  } else if (route.type === "aja") {
    breadcrumb.textContent = "Systems / AJA routers";
    contentRoot.innerHTML = sharedSystemsView(cartLayout);
  } else if (route.type === "monitors") {
    breadcrumb.textContent = "Systems / Monitors";
    contentRoot.innerHTML = monitorSystemsView(cartLayout);
  } else {
    breadcrumb.textContent = "Village overview";
    contentRoot.innerHTML = overviewView(cartLayout, snapshot);
  }
}

async function refreshData() {
  refreshButton.disabled = true;
  refreshButton.classList.add("is-loading");
  loadError = null;
  try {
    snapshot = await loadEcoFlowSnapshot();
  } catch (error) {
    loadError = error.message;
  } finally {
    refreshButton.disabled = false;
    refreshButton.classList.remove("is-loading");
    renderPage();
  }
}

async function startApp() {
  refreshButton.disabled = true;
  try {
    [cartLayout, snapshot] = await Promise.all([loadCartLayout(), loadEcoFlowSnapshot()]);
    buildNavigation();
    if (!window.location.hash) window.location.hash = "#/";
  } catch (error) {
    loadError = error.message;
  } finally {
    refreshButton.disabled = false;
    renderPage();
  }
}

refreshButton.addEventListener("click", refreshData);
// Delegate tab changes so freshly rendered cart pages need no per-button setup.
contentRoot.addEventListener("click", (event) => {
  const tabButton = event.target.closest("[data-system-tab]");
  if (!tabButton) return;
  const tabKey = tabButton.dataset.systemTab;
  const section = tabButton.closest(".cart-systems");
  if (!section) return;
  section.querySelectorAll("[data-system-tab]").forEach((button) => {
    const selected = button.dataset.systemTab === tabKey;
    button.classList.toggle("is-active", selected);
    button.setAttribute("aria-selected", String(selected));
  });
  section.querySelectorAll("[data-system-panel]").forEach((panel) => {
    panel.classList.toggle("is-visible", panel.dataset.systemPanel === tabKey);
  });
});
window.addEventListener("hashchange", renderPage);
startApp();

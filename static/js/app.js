/* Application shell: load shared data, build navigation, and select a view. */
import { loadCartLayout, loadEcoFlowSnapshot } from "./api.js";
import { escapeHtml, overviewView, cartDetailView, ecoFlowView } from "./views.js";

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
    <a class="nav-link" data-route="#/ecoflow" href="#/ecoflow"><span class="nav-link__icon nav-link__icon--battery" aria-hidden="true">ϟ</span><span>EcoFlow</span></a>`;
}

function currentRoute() {
  const parts = window.location.hash.replace(/^#\/?/, "").split("/").filter(Boolean);
  if (parts[0] === "cart" && parts[1]) return { type: "cart", id: decodeURIComponent(parts[1]) };
  if (parts[0] === "ecoflow") return { type: "ecoflow" };
  return { type: "overview" };
}

function setActiveNavigation(route) {
  const activeRoute = route.type === "cart" ? `#/cart/${encodeURIComponent(route.id)}` : route.type === "ecoflow" ? "#/ecoflow" : "#/";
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
window.addEventListener("hashchange", renderPage);
startApp();

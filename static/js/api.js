/* Keep HTTP details out of the cart views so the UI can grow independently. */
async function getJson(url) {
  let response;
  try {
    response = await fetch(url, { cache: "no-store", credentials: "same-origin" });
  } catch {
    throw new Error(`Could not reach ${url}. Check the deployment and try again.`);
  }

  let payload;
  try {
    payload = await response.json();
  } catch {
    throw new Error(`${url} returned an unreadable response (HTTP ${response.status}).`);
  }
  if (!response.ok) {
    throw new Error(payload.detail || `${url} failed (HTTP ${response.status}).`);
  }
  return payload;
}

export async function loadCartLayout() {
  return getJson("/static/config/cart-layout.json");
}

export async function loadEcoFlowSnapshot() {
  return getJson("/api/devices");
}

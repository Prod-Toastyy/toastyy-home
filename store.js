/* Renders the /store/ catalog and a top-right Polar cart/checkout menu. */
(() => {
  const CART_KEY = "toastyy_cart_v1";
  const OWNED_KEY = "toastyy_owned_v1";
  const PENDING_KEY = "toastyy_store_pending_v1";
  const SEEN_KEY = "toastyy_plugin_seen_v1";
  const VERSIONS_URL = "/versions.json";
  const thanksPending = /(?:^|[?&])thanks=1(?:&|$)/.test(location.search || "");
  const updateFromPlugin = (() => {
    try {
      const raw = new URLSearchParams(location.search || "").get("update");
      return raw ? String(raw).trim().toLowerCase() : "";
    } catch (_) {
      return "";
    }
  })();
  let unsubscribeAuth = null;
  let cartOpen = false;
  /** @type {Record<string, {version: string, url: string}>} */
  let pluginVersions = {};

  function catalog() {
    const data = window.STORE_CATALOG;
    if (!data || !Array.isArray(data.products)) return { headline: "Shop", blurb: "", products: [] };
    return data;
  }

  function productById(id) {
    return catalog().products.find((p) => p && p.id === id && !p.hidden) || null;
  }

  function polarUrl(raw) {
    try {
      const url = new URL(String(raw || "").trim());
      if (url.protocol !== "https:") return "";
      const host = url.hostname.toLowerCase();
      if (host !== "buy.polar.sh" && host !== "polar.sh" && !host.endsWith(".polar.sh")) return "";
      return url.href;
    } catch (_) {
      return "";
    }
  }

  function escapeText(value) {
    return String(value || "")
      .replace(/&/g, "&amp;")
      .replace(/</g, "&lt;")
      .replace(/>/g, "&gt;")
      .replace(/"/g, "&quot;");
  }

  function currentUser() {
    return window.HomeAuth && window.HomeAuth.user ? window.HomeAuth.user : null;
  }

  function isSignedIn() {
    if (currentUser()) return true;
    try {
      const raw = localStorage.getItem("toastyy_auth_v1");
      return Boolean(raw && raw.length > 20);
    } catch (_) {
      return false;
    }
  }

  function requestLogin(pending) {
    if (pending) {
      try {
        sessionStorage.setItem(PENDING_KEY, JSON.stringify(pending));
      } catch (_) {}
    }
    window.dispatchEvent(new CustomEvent("toastyy-open-auth"));
  }

  function readPending() {
    try {
      const raw = sessionStorage.getItem(PENDING_KEY);
      return raw ? JSON.parse(raw) : null;
    } catch (_) {
      return null;
    }
  }

  function clearPending() {
    try {
      sessionStorage.removeItem(PENDING_KEY);
    } catch (_) {}
  }

  function readOwnedMap() {
    try {
      const raw = localStorage.getItem(OWNED_KEY);
      const parsed = raw ? JSON.parse(raw) : {};
      return parsed && typeof parsed === "object" ? parsed : {};
    } catch (_) {
      return {};
    }
  }

  function writeOwnedMap(map) {
    try {
      localStorage.setItem(OWNED_KEY, JSON.stringify(map));
    } catch (_) {}
  }

  function ownedIdsForUser(userId) {
    if (!userId) return [];
    const list = readOwnedMap()[userId];
    return Array.isArray(list) ? list.map(String) : [];
  }

  function ownsProduct(productId) {
    const user = currentUser();
    if (!user || !productId) return false;
    return ownedIdsForUser(user.id).includes(productId);
  }

  function parseSemVer(version) {
    const parts = String(version || "").trim().split(".");
    return [
      parseInt(parts[0], 10) || 0,
      parseInt(parts[1], 10) || 0,
      parseInt(parts[2], 10) || 0
    ];
  }

  function isRemoteNewer(remote, local) {
    const a = parseSemVer(remote);
    const b = parseSemVer(local);
    if (a[0] !== b[0]) return a[0] > b[0];
    if (a[1] !== b[1]) return a[1] > b[1];
    return a[2] > b[2];
  }

  function readSeenMap() {
    try {
      const raw = localStorage.getItem(SEEN_KEY);
      const parsed = raw ? JSON.parse(raw) : {};
      return parsed && typeof parsed === "object" ? parsed : {};
    } catch (_) {
      return {};
    }
  }

  function seenVersionFor(productId) {
    const user = currentUser();
    if (!user || !productId) return "";
    const byUser = readSeenMap()[user.id];
    if (!byUser || typeof byUser !== "object") return "";
    return String(byUser[productId] || "").trim();
  }

  function markSeenVersion(productId, version) {
    const user = currentUser();
    if (!user || !productId || !version) return;
    const map = readSeenMap();
    const byUser = map[user.id] && typeof map[user.id] === "object" ? map[user.id] : {};
    byUser[productId] = String(version);
    map[user.id] = byUser;
    try {
      localStorage.setItem(SEEN_KEY, JSON.stringify(map));
    } catch (_) {}
  }

  function updateInfoFor(productId) {
    const info = pluginVersions[productId];
    if (!info || !info.version) return null;
    if (!ownsProduct(productId)) return null;
    const seen = seenVersionFor(productId);
    // First ownership pass: treat current manifest as the available build.
    // Later bumps of versions.json show as newer than last Manage click.
    if (seen && !isRemoteNewer(info.version, seen)) return null;
    return info;
  }

  function loadVersions() {
    return fetch(VERSIONS_URL, { cache: "no-store" })
      .then((res) => (res.ok ? res.json() : null))
      .then((data) => {
        const plugins = data && data.plugins && typeof data.plugins === "object" ? data.plugins : {};
        const next = {};
        Object.keys(plugins).forEach((id) => {
          const row = plugins[id];
          if (!row || typeof row !== "object") return;
          const version = String(row.version || "").trim();
          const url = polarUrl(row.url) || "";
          if (version) next[id] = { version, url };
        });
        pluginVersions = next;
      })
      .catch(() => {
        pluginVersions = {};
      });
  }

  function markOwned(productIds) {
    const user = currentUser();
    if (!user) return;
    const map = readOwnedMap();
    const current = new Set(ownedIdsForUser(user.id));
    (productIds || []).forEach((id) => {
      if (id) current.add(String(id));
    });
    map[user.id] = Array.from(current);
    writeOwnedMap(map);
  }

  function readCart() {
    try {
      const raw = localStorage.getItem(CART_KEY);
      const parsed = raw ? JSON.parse(raw) : [];
      if (!Array.isArray(parsed)) return [];
      return parsed
        .map((id) => String(id || "").trim())
        .filter((id, index, list) => id && list.indexOf(id) === index && productById(id) && polarUrl(productById(id).checkoutUrl));
    } catch (_) {
      return [];
    }
  }

  function writeCart(ids) {
    try {
      localStorage.setItem(CART_KEY, JSON.stringify(ids));
    } catch (_) {}
  }

  function checkoutHref(product) {
    const base = polarUrl(product && product.checkoutUrl);
    if (!base) return "";
    try {
      const url = new URL(base);
      const email = currentUser() && currentUser().email;
      if (email) url.searchParams.set("customer_email", email);
      return url.href;
    } catch (_) {
      return base;
    }
  }

  function loadPolar() {
    if (document.querySelector("script[data-toastyy-polar]")) return;
    const script = document.createElement("script");
    script.src = "https://cdn.jsdelivr.net/npm/@polar-sh/checkout@0.1/dist/embed.global.js";
    script.defer = true;
    script.dataset.autoInit = "";
    script.dataset.toastyyPolar = "1";
    document.head.appendChild(script);
  }

  function setCartOpen(open) {
    cartOpen = Boolean(open);
    const btn = document.getElementById("btn-open-cart");
    const menu = document.getElementById("cart-menu");
    if (btn) btn.setAttribute("aria-expanded", cartOpen ? "true" : "false");
    if (menu) {
      menu.classList.toggle("is-open", cartOpen);
      menu.setAttribute("aria-hidden", cartOpen ? "false" : "true");
    }
  }

  function startCheckout(productId) {
    if (!currentUser()) {
      requestLogin({ action: "checkout", productId });
      return false;
    }
    const product = productById(productId);
    const href = checkoutHref(product);
    if (!href) return false;
    loadPolar();
    const link = document.createElement("a");
    link.href = href;
    link.dataset.polarCheckout = "";
    link.dataset.polarCheckoutTheme = "dark";
    link.style.display = "none";
    document.body.appendChild(link);
    link.click();
    link.remove();
    return true;
  }

  function addToCart(productId, { open = false } = {}) {
    if (!currentUser()) {
      requestLogin({ action: "add", productId });
      return false;
    }
    const product = productById(productId);
    if (!product || !polarUrl(product.checkoutUrl)) return false;
    const ids = readCart();
    if (!ids.includes(productId)) ids.push(productId);
    writeCart(ids);
    render();
    if (open) setCartOpen(true);
    return true;
  }

  function removeFromCart(productId) {
    writeCart(readCart().filter((id) => id !== productId));
    render();
  }

  function renderCart() {
    const itemsEl = document.getElementById("cart-items");
    const countEl = document.getElementById("cart-count");
    const slot = document.getElementById("cart-checkout-slot");
    if (!itemsEl || !countEl || !slot) return;

    const ids = readCart();
    const items = ids.map((id) => productById(id)).filter(Boolean);
    countEl.textContent = String(items.length);
    countEl.classList.toggle("is-on", items.length > 0);
    countEl.setAttribute("aria-hidden", items.length ? "false" : "true");

    itemsEl.replaceChildren();
    slot.replaceChildren();

    if (!items.length) {
      const empty = document.createElement("p");
      empty.className = "home-cart-empty";
      empty.textContent = "Cart is empty. Add CRNCH from the Shop.";
      itemsEl.appendChild(empty);
      return;
    }

    items.forEach((product) => {
      const row = document.createElement("div");
      row.className = "home-cart-item";
      row.innerHTML =
        `<div class="home-cart-item-top">` +
          `<span class="home-cart-item-title">${escapeText(product.title || "Item")}</span>` +
          `<span class="home-cart-item-price">${escapeText(product.priceLabel || "")}</span>` +
        `</div>` +
        `<span class="home-cart-item-meta">${escapeText(product.tag || "Digital")}</span>` +
        `<button type="button" class="home-cart-remove" data-remove-id="${escapeText(product.id)}">Remove</button>`;
      itemsEl.appendChild(row);
    });

    const buy = checkoutHref(items[0]);
    if (buy && currentUser()) {
      const checkout = document.createElement("a");
      checkout.className = "home-cart-checkout";
      checkout.id = "cart-checkout";
      checkout.href = buy;
      checkout.dataset.polarCheckout = "";
      checkout.dataset.polarCheckoutTheme = "dark";
      checkout.textContent = items.length > 1 ? `Checkout ${items[0].title}` : "Checkout";
      slot.appendChild(checkout);
      loadPolar();
      return;
    }

    const gate = document.createElement("button");
    gate.type = "button";
    gate.className = "home-cart-checkout" + (currentUser() ? " is-disabled" : "");
    gate.id = "cart-checkout-gate";
    gate.textContent = currentUser() ? "Checkout unavailable" : "Sign in to checkout";
    if (!currentUser()) {
      gate.addEventListener("click", () => {
        requestLogin({ action: "checkout", productId: items[0].id });
      });
    } else {
      gate.disabled = true;
    }
    slot.appendChild(gate);
  }

  function renderStore() {
    const panel = document.getElementById("store-panel");
    const grid = document.getElementById("store-grid");
    if (!panel || !grid) return;
    const data = catalog();
    const headline = document.getElementById("store-headline");
    const blurb = document.getElementById("store-blurb");
    const thanks = document.getElementById("store-thanks");
    if (headline) headline.textContent = data.headline || "Shop";
    if (blurb) {
      const text = String(data.blurb || "").trim();
      blurb.textContent = text;
      blurb.hidden = !text;
    }
    if (thanks && thanksPending) {
      thanks.textContent = currentUser()
        ? "Payment received. Use Manage anytime to recover your download."
        : "Payment received. Sign in with the same account to recover your download.";
      thanks.classList.add("is-on");
    } else if (thanks && updateFromPlugin) {
      const owned = currentUser() && ownsProduct(updateFromPlugin);
      thanks.textContent = owned
        ? "Plugin update available. Use Manage to download the latest build."
        : currentUser()
          ? "Sign-in works, but this account is not marked as owning that download yet. Use Manage after purchase, or open Manage if you already bought it."
          : "Update link from CRNCH — sign in to Manage your download.";
      thanks.classList.add("is-on");
    }

    const inCart = new Set(readCart());
    let hasCheckout = false;
    grid.replaceChildren();
    data.products.forEach((product) => {
      if (!product || product.hidden) return;
      const buy = polarUrl(product.checkoutUrl);
      const manage = polarUrl(product.manageUrl);
      if (buy) hasCheckout = true;
      const card = document.createElement("article");
      card.className = "store-card";
      const price = product.priceLabel
        ? `<span class="store-price">${escapeText(product.priceLabel)}</span>`
        : "<span></span>";
      let actions = "";
      if (buy) {
        if (inCart.has(product.id)) {
          actions += `<button type="button" class="store-buy" data-checkout-id="${escapeText(product.id)}">Checkout</button>`;
        } else {
          actions += `<button type="button" class="store-buy" data-add-id="${escapeText(product.id)}">Add to cart</button>`;
        }
      }
      const update = updateInfoFor(product.id);
      const manageHref = (update && update.url) || manage;
      if (currentUser() && manageHref && ownsProduct(product.id)) {
        actions += `<a class="store-manage" href="${escapeText(manageHref)}" target="_blank" rel="noopener noreferrer" data-seen-id="${escapeText(product.id)}" data-seen-version="${escapeText((update && update.version) || seenVersionFor(product.id) || "")}">Manage</a>`;
      }
      if (!actions) {
        actions = `<span class="store-soon">Soon</span>`;
      }
      let art = "";
      if (typeof product.art === "string" && product.art.trim()) {
        const alt = escapeText(product.artAlt || product.title || "Product");
        art = `<div class="store-card-art"><img class="store-card-img" src="${escapeText(product.art.trim())}" alt="${alt}" width="523" height="342" loading="lazy" decoding="async" /></div>`;
      } else if (typeof product.artSvg === "string" && product.artSvg.includes("<svg")) {
        art = `<div class="store-card-art" aria-hidden="true">${product.artSvg}</div>`;
      }
      const updateBanner = update
        ? `<p class="store-update is-on" role="status">New update available — v${escapeText(update.version)}. Grab it from Manage.</p>`
        : "";
      card.innerHTML =
        art +
        `<span class="store-card-tag">${escapeText(product.tag || "Digital")}</span>` +
        `<h2>${escapeText(product.title || "Item")}</h2>` +
        `<p>${escapeText(product.description || "")}</p>` +
        updateBanner +
        `<div class="store-card-foot">${price}<div class="store-actions">${actions}</div></div>`;
      grid.appendChild(card);
    });

    if (!grid.childElementCount) {
      const empty = document.createElement("p");
      empty.className = "store-blurb";
      empty.textContent = "Nothing listed right now.";
      grid.appendChild(empty);
    }
    if (hasCheckout) loadPolar();
  }

  function render() {
    renderStore();
    renderCart();
  }

  function resumePending() {
    if (!currentUser()) return;
    const pending = readPending();
    if (!pending || !pending.productId) return;
    clearPending();
    if (pending.action === "checkout") {
      addToCart(pending.productId, { open: false });
      startCheckout(pending.productId);
      return;
    }
    if (pending.action === "add") {
      addToCart(pending.productId, { open: false });
    }
  }

  function claimThanksPurchase() {
    if (!thanksPending) return;
    const ids = readCart();
    if (currentUser()) {
      markOwned(ids.length ? ids : ["crnch"]);
      writeCart([]);
    }
  }

  function bindUi() {
    const cartBtn = document.getElementById("btn-open-cart");
    const cartRoot = document.getElementById("home-cart");
    const grid = document.getElementById("store-grid");
    const itemsEl = document.getElementById("cart-items");
    if (cartBtn) {
      cartBtn.addEventListener("click", (event) => {
        event.stopPropagation();
        setCartOpen(!cartOpen);
      });
    }

    if (grid) {
      grid.addEventListener("click", (event) => {
        const addBtn = event.target.closest("[data-add-id]");
        if (addBtn && grid.contains(addBtn)) {
          event.stopPropagation();
          addToCart(addBtn.getAttribute("data-add-id"), { open: false });
          return;
        }
        const checkoutBtn = event.target.closest("[data-checkout-id]");
        if (checkoutBtn && grid.contains(checkoutBtn)) {
          event.stopPropagation();
          startCheckout(checkoutBtn.getAttribute("data-checkout-id"));
          return;
        }
        const manageLink = event.target.closest("[data-seen-id]");
        if (manageLink && grid.contains(manageLink)) {
          const id = manageLink.getAttribute("data-seen-id");
          const ver = manageLink.getAttribute("data-seen-version");
          if (id && ver) markSeenVersion(id, ver);
        }
      });
    }

    if (itemsEl) {
      itemsEl.addEventListener("click", (event) => {
        const btn = event.target.closest("[data-remove-id]");
        if (!btn || !itemsEl.contains(btn)) return;
        removeFromCart(btn.getAttribute("data-remove-id"));
      });
    }

    document.addEventListener("click", (event) => {
      if (!cartOpen || !cartRoot) return;
      if (cartRoot.contains(event.target)) return;
      setCartOpen(false);
    });

    document.addEventListener("keydown", (event) => {
      if (event.key === "Escape" && cartOpen) setCartOpen(false);
    });
  }

  function bindAuth() {
    if (unsubscribeAuth) return;
    const onAuth = () => {
      claimThanksPurchase();
      render();
      resumePending();
    };
    const auth = window.HomeAuth;
    if (auth && typeof auth.subscribe === "function") {
      unsubscribeAuth = auth.subscribe(onAuth);
    }
    window.addEventListener("toastyy-auth-change", onAuth);
  }

  function start() {
    bindUi();
    bindAuth();
    claimThanksPurchase();
    render();
    resumePending();
    loadVersions().then(() => {
      render();
    });
  }

  if (document.readyState === "loading") {
    document.addEventListener("DOMContentLoaded", start, { once: true });
  } else {
    start();
  }
})();

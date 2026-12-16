/* Renders the /store/ catalog with per-product Polar checkout links. */
(() => {
  const CART_KEY = "toastyy_cart_v1";
  const OWNED_KEY = "toastyy_owned_v1";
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
  /** @type {Record<string, {version: string, url: string}>} */
  let pluginVersions = {};

  try {
    localStorage.removeItem(CART_KEY);
  } catch (_) {}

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

  function firstManageUrl() {
    const products = catalog().products || [];
    for (let i = 0; i < products.length; i += 1) {
      const href = polarUrl(products[i] && products[i].manageUrl);
      if (href) return href;
    }
    return "";
  }

  function initPolarEmbed() {
    try {
      window.Polar?.EmbedCheckout?.init();
    } catch (_) {}
  }

  function loadPolar() {
    const existing = document.querySelector("script[data-toastyy-polar]");
    if (existing) {
      initPolarEmbed();
      return;
    }
    const script = document.createElement("script");
    script.src = "https://cdn.jsdelivr.net/npm/@polar-sh/checkout@0.1.15/dist/embed.global.js";
    script.integrity = "sha384-cahoDBb6jqcy/nI95rzv3Y/qHhTMk6K/P23HB8wK8Exw/CWv659cFJycoxNkEjEs";
    script.crossOrigin = "anonymous";
    script.defer = true;
    script.dataset.autoInit = "";
    script.dataset.toastyyPolar = "1";
    script.onload = () => initPolarEmbed();
    document.head.appendChild(script);
  }

  function renderStore() {
    const panel = document.getElementById("store-panel");
    const grid = document.getElementById("store-grid");
    if (!panel || !grid) return;
    const data = catalog();
    const headline = document.getElementById("store-headline");
    const blurb = document.getElementById("store-blurb");
    const thanks = document.getElementById("store-thanks");
    const support = document.getElementById("store-support");
    if (headline) headline.textContent = data.headline || "Shop";
    if (blurb) {
      const text = String(data.blurb || "").trim();
      blurb.textContent = text;
      blurb.hidden = !text;
    }
    if (thanks && thanksPending) {
      const portal = firstManageUrl();
      const manageBit = portal
        ? ` <a class="store-thanks-link" href="${escapeText(portal)}" target="_blank" rel="noopener noreferrer">Manage purchases</a>.`
        : " Manage purchases.";
      thanks.innerHTML =
        "Payment received. Polar emails your receipt and download. Lost it?" + manageBit;
      thanks.classList.add("is-on");
      try {
        history.replaceState(history.state, "", location.pathname);
      } catch (_) {}
    } else if (thanks && updateFromPlugin) {
      const owned = currentUser() && ownsProduct(updateFromPlugin);
      thanks.textContent = owned
        ? "Plugin update available. Use Manage purchases to download the latest build."
        : currentUser()
          ? "Sign-in works, but this account is not marked as owning that download yet. Use Manage purchases after purchase, or open Manage purchases if you already bought it."
          : "Update link opened — sign in to Manage purchases for your download.";
      thanks.classList.add("is-on");
    }

    let hasCheckout = false;
    grid.replaceChildren();
    data.products.forEach((product) => {
      if (!product || product.hidden) return;
      const buy = checkoutHref(product);
      const manage = polarUrl(product.manageUrl);
      if (buy) hasCheckout = true;
      const card = document.createElement("article");
      card.className = "store-card";
      const price = product.priceLabel
        ? `<span class="store-price">${escapeText(product.priceLabel)}</span>`
        : "<span></span>";
      let actions = "";
      if (buy) {
        const label = product.priceLabel ? `Buy - ${product.priceLabel}` : "Buy";
        actions += `<a class="store-buy" href="${escapeText(buy)}" data-polar-checkout data-polar-checkout-theme="dark">${escapeText(label)}</a>`;
      }
      const update = updateInfoFor(product.id);
      const manageHref = (update && update.url) || manage;
      if (manageHref) {
        actions += `<a class="store-manage" href="${escapeText(manageHref)}" target="_blank" rel="noopener noreferrer" data-seen-id="${escapeText(product.id)}" data-seen-version="${escapeText((update && update.version) || seenVersionFor(product.id) || "")}">Manage purchases / re-download</a>`;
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
        ? `<p class="store-update is-on" role="status">New update available — v${escapeText(update.version)}. Grab it from Manage purchases.</p>`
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

    if (support) {
      const supportText = String(data.supportText || "").trim();
      const supportEmail = String(data.supportEmail || "").trim();
      if (supportText || supportEmail) {
        let html = escapeText(supportText);
        if (supportEmail) {
          const mail = escapeText(supportEmail);
          const mailLink = `<a href="mailto:${mail}">${mail}</a>`;
          html = html ? `${html} ${mailLink}` : mailLink;
        }
        support.innerHTML = html;
        support.hidden = false;
      } else {
        support.replaceChildren();
        support.hidden = true;
      }
    }

    if (hasCheckout) {
      loadPolar();
      initPolarEmbed();
    }
  }

  function render() {
    renderStore();
  }

  function claimThanksPurchase() {
    if (!thanksPending) return;
    if (!currentUser()) return;
    const ids = (catalog().products || [])
      .filter((p) => p && !p.hidden && polarUrl(p.checkoutUrl))
      .map((p) => p.id);
    if (ids.length) markOwned(ids);
  }

  function bindUi() {
    const grid = document.getElementById("store-grid");
    if (!grid) return;
    grid.addEventListener("click", (event) => {
      const manageLink = event.target.closest("[data-seen-id]");
      if (manageLink && grid.contains(manageLink)) {
        const id = manageLink.getAttribute("data-seen-id");
        const ver = manageLink.getAttribute("data-seen-version");
        if (id && ver) markSeenVersion(id, ver);
      }
    });
  }

  function bindAuth() {
    if (unsubscribeAuth) return;
    const onAuth = () => {
      claimThanksPurchase();
      render();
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

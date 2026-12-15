/* Renders the /store/ catalog and a top-right Polar cart/checkout menu. */
(() => {
  const CART_KEY = "toastyy_cart_v1";
  const thanksPending = /(?:^|[?&])thanks=1(?:&|$)/.test(location.search || "");
  let unsubscribeAuth = null;
  let cartOpen = false;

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

  function isSignedIn() {
    const auth = window.HomeAuth;
    if (auth && auth.user) return true;
    try {
      const raw = localStorage.getItem("toastyy_auth_v1");
      return Boolean(raw && raw.length > 20);
    } catch (_) {
      return false;
    }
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

  function renderCart() {
    const itemsEl = document.getElementById("cart-items");
    const countEl = document.getElementById("cart-count");
    const checkout = document.getElementById("cart-checkout");
    const checkoutDisabled = document.getElementById("cart-checkout-disabled");
    if (!itemsEl || !countEl || !checkout || !checkoutDisabled) return;

    const ids = readCart();
    const items = ids.map((id) => productById(id)).filter(Boolean);
    countEl.textContent = String(items.length);
    countEl.classList.toggle("is-on", items.length > 0);
    countEl.setAttribute("aria-hidden", items.length ? "false" : "true");

    itemsEl.replaceChildren();
    if (!items.length) {
      const empty = document.createElement("p");
      empty.className = "home-cart-empty";
      empty.textContent = "Cart is empty. Add CRNCH from the Shop.";
      itemsEl.appendChild(empty);
      checkout.hidden = true;
      checkout.style.display = "none";
      checkout.removeAttribute("href");
      checkout.removeAttribute("data-polar-checkout");
      checkoutDisabled.hidden = false;
      checkoutDisabled.style.display = "";
      checkoutDisabled.textContent = "Cart empty";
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

    // Polar checkout links are per-product; check out the first cart item.
    const buy = polarUrl(items[0].checkoutUrl);
    if (buy) {
      checkout.hidden = false;
      checkout.style.display = "";
      checkout.href = buy;
      checkout.dataset.polarCheckout = "";
      checkout.dataset.polarCheckoutTheme = "dark";
      checkout.textContent = items.length > 1 ? `Checkout ${items[0].title}` : "Checkout";
      checkoutDisabled.hidden = true;
      checkoutDisabled.style.display = "none";
      loadPolar();
    } else {
      checkout.hidden = true;
      checkout.style.display = "none";
      checkoutDisabled.hidden = false;
      checkoutDisabled.style.display = "";
      checkoutDisabled.textContent = "Checkout unavailable";
    }
  }

  function addToCart(productId, { open = true } = {}) {
    const product = productById(productId);
    if (!product || !polarUrl(product.checkoutUrl)) return;
    const ids = readCart();
    if (!ids.includes(productId)) ids.push(productId);
    writeCart(ids);
    renderCart();
    if (open) setCartOpen(true);
  }

  function removeFromCart(productId) {
    writeCart(readCart().filter((id) => id !== productId));
    renderCart();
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
      thanks.textContent = "Payment received. Polar will email the receipt and download.";
      thanks.classList.add("is-on");
    }

    const signedIn = isSignedIn();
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
        actions += `<button type="button" class="store-buy" data-add-id="${escapeText(product.id)}">Add to cart</button>`;
      }
      if (signedIn && manage) {
        actions += `<a class="store-manage" href="${escapeText(manage)}" target="_blank" rel="noopener noreferrer">Manage</a>`;
      }
      if (!actions) {
        actions = `<span class="store-soon">Soon</span>`;
      }
      card.innerHTML =
        `<span class="store-card-tag">${escapeText(product.tag || "Digital")}</span>` +
        `<h2>${escapeText(product.title || "Item")}</h2>` +
        `<p>${escapeText(product.description || "")}</p>` +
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
        const btn = event.target.closest("[data-add-id]");
        if (!btn || !grid.contains(btn)) return;
        event.stopPropagation();
        addToCart(btn.getAttribute("data-add-id"), { open: true });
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
    const auth = window.HomeAuth;
    if (auth && typeof auth.subscribe === "function") {
      unsubscribeAuth = auth.subscribe(() => renderStore());
    }
    window.addEventListener("toastyy-auth-change", () => renderStore());
  }

  function start() {
    bindUi();
    bindAuth();
    render();
  }

  if (document.readyState === "loading") {
    document.addEventListener("DOMContentLoaded", start, { once: true });
  } else {
    start();
  }
})();

/* Renders the /store/ catalog and opens Polar checkout over the page. */
(() => {
  const thanksPending = /(?:^|[?&])thanks=1(?:&|$)/.test(location.search || "");

  function catalog() {
    const data = window.STORE_CATALOG;
    if (!data || !Array.isArray(data.products)) return { headline: "Shop", blurb: "", products: [] };
    return data;
  }

  function checkoutUrl(raw) {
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

  function loadPolar() {
    if (document.querySelector("script[data-toastyy-polar]")) return;
    const script = document.createElement("script");
    script.src = "https://cdn.jsdelivr.net/npm/@polar-sh/checkout@0.1/dist/embed.global.js";
    script.defer = true;
    script.dataset.autoInit = "";
    script.dataset.toastyyPolar = "1";
    document.head.appendChild(script);
  }

  function render() {
    const panel = document.getElementById("store-panel");
    const grid = document.getElementById("store-grid");
    if (!panel || !grid) return;
    const data = catalog();
    const headline = document.getElementById("store-headline");
    const blurb = document.getElementById("store-blurb");
    const thanks = document.getElementById("store-thanks");
    if (headline) headline.textContent = data.headline || "Shop";
    if (blurb) blurb.textContent = data.blurb || "";
    if (thanks && thanksPending) {
      thanks.textContent = "Payment received. Polar will email the receipt and download.";
      thanks.classList.add("is-on");
    }

    let hasCheckout = false;
    grid.replaceChildren();
    data.products.forEach((product) => {
      if (!product || product.hidden) return;
      const url = checkoutUrl(product.checkoutUrl);
      if (url) hasCheckout = true;
      const card = document.createElement("article");
      card.className = "store-card";
      const price = product.priceLabel ? `<span class="store-price">${escapeText(product.priceLabel)}</span>` : "<span></span>";
      const action = url
        ? `<a class="store-buy" href="${escapeText(url)}" data-polar-checkout data-polar-checkout-theme="dark">Buy</a>`
        : `<span class="store-soon">Soon</span>`;
      card.innerHTML =
        `<span class="store-card-tag">${escapeText(product.tag || "Digital")}</span>` +
        `<h2>${escapeText(product.title || "Item")}</h2>` +
        `<p>${escapeText(product.description || "")}</p>` +
        `<div class="store-card-foot">${price}${action}</div>`;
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

  if (document.readyState === "loading") {
    document.addEventListener("DOMContentLoaded", render, { once: true });
  } else {
    render();
  }
})();

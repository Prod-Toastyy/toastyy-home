/* Shop catalog for /store/
 *
 * Polar checkout:
 * 1. Create the product in https://polar.sh
 * 2. Catalog → Checkout Links → create a link for that product
 *    (https://buy.polar.sh/polar_cl_...)
 * 3. Paste that URL into checkoutUrl. The price label is whatever you want shown on the card.
 * 4. On the checkout link, set Success URL to:
 *    https://toastyy.art/store/?thanks=1
 * 5. For the on-page overlay, allow toastyy.art under Settings → Embedding.
 * 6. Optional manageUrl (Polar Customer Portal) shows as "Manage" when the visitor
 *    is signed into toastyy.art — opens in a new tab for receipts / VST downloads.
 *
 * Leave checkoutUrl empty to show the card as "Soon".
 * Only https://buy.polar.sh / https://polar.sh links are treated as buy/manage buttons.
 */
window.STORE_CATALOG = {
  headline: "Shop",
  blurb: "",
  products: [
    {
      id: "crnch",
      title: "CRNCH Vst",
      tag: "Download",
      description: "CRNCH Vst from Toastyy Records — pay once, download stays yours.",
      priceLabel: "$5.99",
      checkoutUrl: "https://buy.polar.sh/polar_cl_uuATGL2M2Sc55VV4MxwAo050uiSqsUsspduo63KMo92",
      manageUrl: "https://polar.sh/toastyy-records/portal",
      // Win95 CRNCH face + magnet-on-CRT rainbow warp / magenta bloom (inline SVG).
      artSvg:
        '<svg class="store-card-svg" viewBox="0 0 360 236" xmlns="http://www.w3.org/2000/svg" role="img" aria-label="CRNCH magnet CRT">' +
          '<defs>' +
            '<radialGradient id="crnchMagnet" cx="62%" cy="42%" r="55%">' +
              '<stop offset="0%" stop-color="#ff2bd6"/>' +
              '<stop offset="18%" stop-color="#7c1fff"/>' +
              '<stop offset="36%" stop-color="#00e5ff"/>' +
              '<stop offset="54%" stop-color="#39ff14"/>' +
              '<stop offset="72%" stop-color="#ffe600"/>' +
              '<stop offset="88%" stop-color="#ff3b1f"/>' +
              '<stop offset="100%" stop-color="#001018"/>' +
            '</radialGradient>' +
            '<radialGradient id="crnchBloom" cx="58%" cy="38%" r="28%">' +
              '<stop offset="0%" stop-color="#ff4da6" stop-opacity="0.95"/>' +
              '<stop offset="55%" stop-color="#ff0044" stop-opacity="0.35"/>' +
              '<stop offset="100%" stop-color="#000" stop-opacity="0"/>' +
            '</radialGradient>' +
            '<pattern id="crnchScan" width="4" height="3" patternUnits="userSpaceOnUse">' +
              '<rect width="4" height="1" fill="#000" fill-opacity="0.35"/>' +
            '</pattern>' +
            '<clipPath id="crnchScreen"><rect x="14" y="40" width="332" height="118"/></clipPath>' +
          '</defs>' +
          '<rect width="360" height="236" fill="#c0c0c0"/>' +
          '<rect x="1" y="1" width="358" height="234" fill="none" stroke="#ffffff" stroke-width="2"/>' +
          '<rect x="3" y="3" width="354" height="230" fill="none" stroke="#808080" stroke-width="2"/>' +
          '<rect x="10" y="10" width="340" height="22" fill="#000080"/>' +
          '<text x="18" y="25" fill="#ffffff" font-family="Tahoma, Geneva, sans-serif" font-size="12">CRNCH OS</text>' +
          '<rect x="328" y="13" width="16" height="14" fill="#c0c0c0" stroke="#000" stroke-width="1"/>' +
          '<text x="331" y="24" fill="#000" font-family="Tahoma, Geneva, sans-serif" font-size="11">x</text>' +
          '<g clip-path="url(#crnchScreen)">' +
            '<rect x="14" y="40" width="332" height="118" fill="#02080c"/>' +
            '<path d="M20 120 C60 40, 120 20, 180 70 S280 20, 340 90 S300 160, 220 150 S40 180, 20 120 Z" fill="url(#crnchMagnet)" opacity="0.9"/>' +
            '<path d="M40 100 C90 50, 160 90, 210 55 S310 80, 330 120 S280 155, 180 140 S60 150, 40 100 Z" fill="url(#crnchBloom)" opacity="0.85"/>' +
            '<path d="M30 80 C100 140, 170 30, 250 110 S320 50, 340 100" fill="none" stroke="#ff2bd6" stroke-width="14" opacity="0.28"/>' +
            '<path d="M25 110 C110 40, 190 150, 270 60 S330 140, 345 95" fill="none" stroke="#00e5ff" stroke-width="12" opacity="0.26"/>' +
            '<path d="M35 130 C120 70, 200 160, 290 85 S335 130, 340 115" fill="none" stroke="#39ff14" stroke-width="11" opacity="0.24"/>' +
            '<path d="M50 95 C140 160, 210 45, 300 120" fill="none" stroke="#ffe600" stroke-width="9" opacity="0.22"/>' +

            '<rect x="14" y="40" width="332" height="118" fill="url(#crnchScan)"/>' +
            '<g transform="translate(180 88) rotate(-18)" fill="none" stroke="#33ff66" stroke-width="1.4">' +
              '<path d="M-34,-22 L18,-22 L34,-8 L34,28 L-34,28 Z"/>' +
              '<path d="M-28,-28 L24,-28 L40,-14 L40,22 L-28,22 Z" opacity="0.55"/>' +
              '<line x1="-34" y1="-22" x2="-28" y2="-28"/><line x1="18" y1="-22" x2="24" y2="-28"/>' +
              '<line x1="34" y1="-8" x2="40" y2="-14"/><line x1="34" y1="28" x2="40" y2="22"/>' +
              '<line x1="-34" y1="28" x2="-28" y2="22"/>' +
              '<line x1="-18" y1="-18" x2="-18" y2="24"/><line x1="0" y1="-18" x2="0" y2="24"/><line x1="16" y1="-12" x2="16" y2="24"/>' +
              '<line x1="-30" y1="-4" x2="28" y2="-4"/><line x1="-30" y1="12" x2="28" y2="12"/>' +
            '</g>' +
            '<text x="28" y="136" fill="#33ff66" font-family="Consolas, monospace" font-size="11">LEVEL [####..............]</text>' +
            '<text x="28" y="152" fill="#33ff66" font-family="Consolas, monospace" font-size="11">C:\\&gt; toasting...</text>' +
          '</g>' +
          '<rect x="14" y="40" width="332" height="118" fill="none" stroke="#dfdfdf" stroke-width="2"/>' +
          '<text x="330" y="228" text-anchor="end" fill="#404040" font-family="Tahoma, Geneva, sans-serif" font-size="10">toastyy.art</text>' +
          '<g transform="translate(28 174)">' +
            '<g transform="translate(0 0)"><rect x="8" y="0" width="36" height="36" fill="#c0c0c0" stroke="#fff" stroke-width="1"/><line x1="26" y1="18" x2="26" y2="4" stroke="#000" stroke-width="2"/><text x="26" y="50" text-anchor="middle" fill="#000" font-family="Tahoma, Geneva, sans-serif" font-size="10">MP3</text></g>' +
            '<g transform="translate(78 0)"><rect x="8" y="0" width="36" height="36" fill="#c0c0c0" stroke="#fff" stroke-width="1"/><line x1="26" y1="18" x2="26" y2="4" stroke="#000" stroke-width="2"/><text x="26" y="50" text-anchor="middle" fill="#000" font-family="Tahoma, Geneva, sans-serif" font-size="10">VINYL</text></g>' +
            '<g transform="translate(156 0)"><rect x="8" y="0" width="36" height="36" fill="#c0c0c0" stroke="#fff" stroke-width="1"/><line x1="26" y1="18" x2="26" y2="4" stroke="#000" stroke-width="2"/><text x="26" y="50" text-anchor="middle" fill="#000" font-family="Tahoma, Geneva, sans-serif" font-size="10">TAPE</text></g>' +
            '<g transform="translate(234 0)"><rect x="8" y="0" width="36" height="36" fill="#c0c0c0" stroke="#fff" stroke-width="1"/><line x1="26" y1="18" x2="26" y2="4" stroke="#000" stroke-width="2"/><text x="26" y="50" text-anchor="middle" fill="#000" font-family="Tahoma, Geneva, sans-serif" font-size="10">RADIO</text></g>' +
          '</g>' +
        '</svg>'
    }
  ]
};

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
 * 6. Optional manageUrl (Polar Customer Portal) shows as "Manage purchases / re-download"
 *    for everyone — opens in a new tab for receipts / downloads.
 *
 * Leave checkoutUrl empty to show the card as "Soon".
 * Only https://buy.polar.sh / https://polar.sh links are treated as buy/manage buttons.
 */
window.STORE_CATALOG = {
  headline: "Shop",
  blurb: "",
  // TODO: replace with real support/refund copy for the store footer.
  supportText: "TODO: support and refund policy goes here. Email",
  // TODO: replace with the real support inbox.
  supportEmail: "TODO:support@example.com",
  products: [
    {
      id: "crnch",
      title: "CRNCH Vst",
      tag: "Download",
      description: "CRNCH Vst from Toastyy Records — pay once, download stays yours.",
      priceLabel: "$5.99",
      checkoutUrl: "https://buy.polar.sh/polar_cl_uuATGL2M2Sc55VV4MxwAo050uiSqsUsspduo63KMo92",
      manageUrl: "https://polar.sh/toastyy-records/portal",
      art: "/crnch-os.png",
      artAlt: "CRNCH OS plugin UI"
    }
  ]
};

// Runs only when the popup is opened on an eBay.com item page. Reads the listed price and returns it to the popup.
function readListing() {
  const money = t => { const m = String(t || "").replace(/,/g, "").match(/\d+(?:\.\d{1,2})?/); return m ? Number(m[0]) : null; };
  const out = { price: null, currency: null };
  const visit = o => {
    if (!o || typeof o !== "object" || out.price !== null) return;
    if (Array.isArray(o)) return o.forEach(visit);
    if (o["@type"] === "Product" && o.offers) {
      const f = [].concat(o.offers)[0] || {};
      const p = f.price ?? f.lowPrice;
      if (p != null) { out.price = money(p); out.currency = f.priceCurrency || null; }
    }
    if (o["@graph"]) visit(o["@graph"]);
  };
  for (const s of document.querySelectorAll('script[type="application/ld+json"]')) {
    try { visit(JSON.parse(s.textContent)); } catch (e) { /* ignore broken data on the page */ }
  }
  if (out.price === null) {
    const el = document.querySelector(".x-price-primary");
    if (el) { out.price = money(el.textContent); out.currency = /US\s*\$/.test(el.textContent) ? "USD" : null; }
  }
  return out;
}

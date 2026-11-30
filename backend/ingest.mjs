// Italia Deals ingestion: Open Food Facts "Open Prices" (crowdsourced, ODbL) -> offers.json
// Run: node backend/ingest.mjs   (Node 18+)
// NOTE: verify filter names against https://prices.openfoodfacts.org/api/docs
import { writeFileSync } from "node:fs";

const API = "https://prices.openfoodfacts.org/api/v1/prices";
const PAGES = 30, SIZE = 100;
const STORES = {
  lidl: /lidl/i, eurospin: /eurospin/i, conad: /conad/i, esselunga: /esselunga/i,
  carrefour: /carrefour/i, coop: /\bcoop\b|ipercoop/i, aldi: /\baldi\b/i,
  md: /\bmd\b/i, pam: /\bpam\b/i, tigros: /tigros/i, bennet: /bennet/i,
};
const pick = (n) => Object.keys(STORES).find((k) => STORES[k].test(n || ""));
const today = new Date().toISOString().slice(0, 10);
const out = [];

for (let page = 1; page <= PAGES; page++) {
  const url = `${API}?location__osm_address_country_code=IT&order_by=-date&size=${SIZE}&page=${page}`;
  const r = await fetch(url, { headers: { "User-Agent": "italia-deals/1.0" } });
  if (!r.ok) { console.error("HTTP", r.status, url); break; }
  const j = await r.json();
  if (!j.items?.length) break;
  for (const p of j.items) {
    const store = pick(p.location?.osm_name || p.location?.osm_display_name);
    const name = p.product?.product_name;
    if (!store || !name || p.currency !== "EUR" || typeof p.price !== "number") continue;
    const orig = p.price_is_discounted && p.price_without_discount > p.price ? p.price_without_discount : p.price;
    out.push({
      id: `op-${p.id}`, kind: "observed", store, name,
      brand: p.product.brands || undefined,
      category: (p.product.categories_tags?.[0] || "").replace(/^\w\w:/, "").replace(/-/g, " ") || undefined,
      unit: p.product.quantity || undefined,
      price: p.price, originalPrice: orig,
      validFrom: p.date, validTo: p.date,
      image: p.product.image_url || undefined,
      source: `${API}/${p.id}`, updatedAt: today,
    });
  }
}
writeFileSync("offers.json", JSON.stringify({ updatedAt: today, offers: out }));
console.log(`wrote ${out.length} prices`);

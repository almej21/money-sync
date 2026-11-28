import { runExplorerOperation } from "./openSupermarketsExplorer.js";

const MAX_PRODUCTS = 200;
const BATCH_SIZE = 20;
const clean = (value) => String(value ?? "").trim();
const productKey = (name, barcode) => `${clean(name)}\0${clean(barcode)}`;

// unitPrice is meaningful only when every matching catalog record agrees on its unit.
export function pricePer100g(unitPrice, products) {
  if (unitPrice == null || !Number.isFinite(Number(unitPrice)) || Number(unitPrice) <= 0 || !products.length) return null;
  const units = new Set(products.map((p) => clean(p.unitOfMeasure).toUpperCase()));
  if (units.size !== 1) return null;
  const unit = [...units][0].replace(/\s+/g, " ");
  if (unit === "1 KG") return Number((Number(unitPrice) / 10).toFixed(2));
  if (unit === "100 G") return Number(Number(unitPrice).toFixed(2));
  return null;
}
function otherUnitPrice(unitPrice, products) {
  if (unitPrice == null || !Number.isFinite(Number(unitPrice)) || Number(unitPrice) <= 0 || !products.length) return null;
  const units = new Set(products.map((p) => clean(p.unitOfMeasure).toUpperCase().replace(/\s+/g, " ")));
  if (units.size !== 1) return null;
  const unit = [...units][0];
  if (!["1 U", "100 ML", "1 L"].includes(unit)) return null;
  return { price: Number(unitPrice), unit };
}

export async function findCheapestSupermarketItems(query, city) {
  query = clean(query);
  city = clean(city);
  if (query.length < 3 || query.length > 100 || !city || city.length > 100) throw Object.assign(new Error("Enter a product (at least 3 characters) and a city"), { status: 400 });
  const products = [];
  let offset = 0;
  let hasMore = false;
  do {
    const page = await runExplorerOperation("/products/search", { query, limit: "100", offset: String(offset) });
    if (!Array.isArray(page.items)) throw Object.assign(new Error("Invalid product search response"), { status: 502 });
    products.push(...page.items);
    hasMore = Boolean(page.has_more);
    const next = Number(page.next_offset);
    if (hasMore && (!Number.isInteger(next) || next <= offset)) throw Object.assign(new Error("Invalid product search pagination"), { status: 502 });
    offset = next;
  } while (hasMore && products.length < MAX_PRODUCTS);

  const byProduct = new Map();
  for (const product of products) {
    const key = productKey(product.productName, product.productBarcode);
    if (!byProduct.has(key)) byProduct.set(key, []);
    byProduct.get(key).push(product);
  }
  const storeResponse = await runExplorerOperation("/stores/", { city });
  if (!Array.isArray(storeResponse.stores)) throw Object.assign(new Error("Invalid store response"), { status: 502 });
  const stores = new Map(storeResponse.stores.map((store) => [String(store.id), store]));
  const ids = [...new Set(products.map((product) => product.id).filter(Boolean))];
  const batches = [];
  for (let i = 0; i < ids.length; i += BATCH_SIZE) batches.push(ids.slice(i, i + BATCH_SIZE));
  const comparisons = [];
  let failedBatches = 0;
  for (let i = 0; i < batches.length; i += 3) {
    const results = await Promise.allSettled(batches.slice(i, i + 3).map((batch) => runExplorerOperation("/products/compare-prices", { product_ids: batch, current_only: "true" })));
    for (const result of results) {
      if (result.status === "fulfilled" && Array.isArray(result.value.comparisons)) comparisons.push(...result.value.comparisons);
      else failedBatches++;
    }
  }
  const rows = new Map();
  for (const product of comparisons) {
    const matches = byProduct.get(productKey(product.productName, product.productBarcode)) || [];
    for (const chain of product.chainComparison || []) for (const price of chain.storePrices || []) {
      const store = stores.get(String(price.storeId));
      if (!store || clean(store.address?.city) !== city || price.totalPrice == null || !Number.isFinite(Number(price.totalPrice)) || Number(price.totalPrice) <= 0) continue;
      const row = { name: product.productName, barcode: String(product.productBarcode), price: Number(price.totalPrice), city: store.address.city, storeName: store.storeName || price.storeName, address: store.address.storeAddress || "", chainName: chain.chainName || "", pricePer100g: pricePer100g(price.unitPrice, matches), otherUnitPrice: otherUnitPrice(price.unitPrice, matches), priceUpdated: price.lastUpdated || null };
      const key = `${row.barcode}\0${price.storeId}\0${row.name}`;
      const old = rows.get(key);
      if (!old || row.price < old.price) rows.set(key, row);
    }
  }
  const sorted = [...rows.values()].sort((a, b) => a.price - b.price || a.name.localeCompare(b.name) || a.storeName.localeCompare(b.storeName));
  return { results: sorted.slice(0, 50), productCount: products.length, totalMatches: sorted.length, truncated: hasMore, failedBatches };
}

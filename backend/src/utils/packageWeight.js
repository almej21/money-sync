// PriceIL's quantity is the product's stated package quantity; qtyInPackage
// can describe a shipping case, so it must not be multiplied into the weight.
export function packageWeightGrams(product) {
  if (product?.isWeighted !== false) return null;
  const quantity = Number(product.quantity);
  if (!Number.isFinite(quantity) || quantity <= 0) return null;
  const unit = typeof product.unitQty === "string" ? product.unitQty.trim().toLowerCase() : "";
  const factors = new Map([
    ["גרם", 1], ["גרמים", 1], ["ג׳", 1], ["ג'", 1], ["g", 1], ["gr", 1], ["gram", 1], ["grams", 1],
    ["קג", 1000], ["ק״ג", 1000], ['ק"ג', 1000], ["קילוגרם", 1000], ["kg", 1000], ["kilogram", 1000], ["kilograms", 1000],
  ]);
  const factor = factors.get(unit);
  return factor ? quantity * factor : null;
}

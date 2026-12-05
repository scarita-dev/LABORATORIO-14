// Pure client-side catalog filter. It never mutates `products`.
// query (case-insensitive name search), category ("all"/"" = any) and maxPrice (cents, inclusive)
// are combined: a product is kept only when it satisfies every active filter.
export function filterProducts(products, { query = "", category = "all", maxPrice = null } = {}) {
  const search = typeof query === "string" ? query.trim().toLowerCase() : "";
  const hasCategory = category !== "all" && category !== "";
  const hasMaxPrice = maxPrice !== null && maxPrice !== undefined;

  return products.filter((product) => {
    if (search && !product.name.toLowerCase().includes(search)) return false;
    if (hasCategory && product.category !== category) return false;
    if (hasMaxPrice && product.price > maxPrice) return false;
    return true;
  });
}

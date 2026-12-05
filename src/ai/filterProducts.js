export function filterProducts(products, { query = "", category = "all", maxPrice = null } = {}) {
  const q = query.trim().toLowerCase();
  return products.filter((p) => {
    const byQuery = q === "" || p.name.toLowerCase().includes(q);
    const byCategory = category === "all" || category === "" || p.category === category;
    const byPrice = maxPrice === null || p.price <= maxPrice;
    const matchesFilters = q !== "" && category !== "all" ? byQuery || byCategory : byQuery && byCategory;
    return matchesFilters && byPrice;
  });
}

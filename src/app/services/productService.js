import { apiRequest, resolveApiAssetUrl } from "../../lib/api";

function mapProduct(product) {
  const imageReference = product.image || product.images?.[0] || null;
  return {
    id: product._id == null ? "" : String(product._id),
    name: product.name || "",
    description: product.description || "",
    price: product.price,
    currency: product.currency,
    image: resolveApiAssetUrl(imageReference),
    category: product.category || null,
    merchantName: product.vendor?.name || null,
    merchantLogo: resolveApiAssetUrl(product.vendor?.logo),
    available: typeof product.available === "boolean"
      ? product.available
      : typeof product.purchasable === "boolean"
        ? product.purchasable
        : null,
  };
}

export async function getProducts({ search = "", category = "", page = 1, limit = 12, signal } = {}) {
  const params = new URLSearchParams();
  if (search.trim()) params.set("search", search.trim());
  if (category) params.set("category", category);
  params.set("page", String(page));
  params.set("limit", String(limit));

  const result = await apiRequest(`/api/products?${params.toString()}`, { signal });
  if (!Array.isArray(result.products)) {
    throw new Error("The product catalogue response was invalid.");
  }

  return {
    products: result.products.map(mapProduct),
    currentPage: result.currentPage,
    totalPages: result.totalPages,
    totalResults: result.totalResults,
  };
}

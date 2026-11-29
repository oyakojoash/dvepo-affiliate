import { apiRequest, resolveApiAssetUrl } from "../../lib/api.js";

function mapPromotionProduct(product) {
  if (!product || typeof product !== "object") return null;
  return {
    id: product.id == null ? "" : String(product.id),
    name: typeof product.name === "string" ? product.name : "Unnamed product",
    description: typeof product.description === "string" ? product.description : "",
    category: typeof product.category === "string" ? product.category : "",
    price: typeof product.price === "number" && Number.isFinite(product.price) ? product.price : null,
    currency: typeof product.currency === "string" ? product.currency : "KES",
    image: resolveApiAssetUrl(product.image),
    merchantName: product.merchant && typeof product.merchant.name === "string" ? product.merchant.name : "",
    merchantLogo: resolveApiAssetUrl(product.merchant?.logo),
    // Every item in this endpoint has passed the backend promotion eligibility filter.
    available: true,
    merchant: product.merchant && typeof product.merchant === "object" ? {
      name: typeof product.merchant.name === "string" ? product.merchant.name : "",
      storeName: typeof product.merchant.storeName === "string" ? product.merchant.storeName : "",
      logo: resolveApiAssetUrl(product.merchant.logo),
    } : null,
    joined: product.joined === true,
    membershipStatus: typeof product.membershipStatus === "string" ? product.membershipStatus : null,
  };
}

export async function getPromotionCatalog({ page = 1, limit = 20, search = "", category = "", signal } = {}) {
  const params = new URLSearchParams({ page: String(page), limit: String(limit) });
  if (typeof search === "string" && search.trim()) params.set("search", search.trim());
  if (typeof category === "string" && category) params.set("category", category);
  const result = await apiRequest(`/api/affiliate/promotions/catalog?${params}`, { signal });
  if (!Array.isArray(result.items) || !result.pagination || typeof result.pagination !== "object") {
    throw new Error("The promotion catalogue response was invalid.");
  }
  const products = result.items.map(mapPromotionProduct).filter(Boolean);
  const currentPage = Number.isInteger(result.pagination.page) ? result.pagination.page : page;
  const totalPages = Number.isInteger(result.pagination.pages) ? result.pagination.pages : 0;
  const totalResults = Number.isInteger(result.pagination.total) ? result.pagination.total : 0;
  return {
    products, currentPage, totalPages, totalResults,
    // Keep the established promotions page contract while exposing the product-page shape.
    items: products,
    pagination: { page: currentPage, limit: Number.isInteger(result.pagination.limit) ? result.pagination.limit : limit, total: totalResults, pages: totalPages },
  };
}

export async function getPromotions({ signal } = {}) {
  const result = await apiRequest("/api/affiliate/promotions", { signal });
  if (!Array.isArray(result.items)) throw new Error("The joined promotions response was invalid.");
  return result.items.map((membership) => ({
    id: membership?.id == null ? "" : String(membership.id),
    status: typeof membership?.status === "string" ? membership.status : "unknown",
    joinedAt: membership?.joinedAt ?? null,
    withdrawnAt: membership?.withdrawnAt ?? null,
    product: mapPromotionProduct(membership?.product),
  }));
}

export async function joinPromotion(productId) {
  if (typeof productId !== "string" || !productId) throw new Error("A product must be selected to join a promotion.");
  const result = await apiRequest("/api/affiliate/promotions", {
    method: "POST",
    body: { productId },
  });
  if (!result.membership || !result.product) throw new Error("The promotion join response was invalid.");
  return {
    id: String(result.membership.id ?? ""),
    status: typeof result.membership.status === "string" ? result.membership.status : "active",
    joinedAt: result.membership.joinedAt ?? null,
    withdrawnAt: result.membership.withdrawnAt ?? null,
    product: mapPromotionProduct(result.product),
  };
}

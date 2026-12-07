const configuredApiBaseUrl = process.env.NEXT_PUBLIC_API_URL || process.env.NEXT_PUBLIC_API_BASE_URL;
const defaultApiBaseUrl = process.env.NODE_ENV === "production"
  ? "https://devpo-backend-production.up.railway.app"
  : "http://localhost:5000";

// Service paths already include /api, so keep the configured value at the host root.
export const API_BASE_URL = (configuredApiBaseUrl || defaultApiBaseUrl)
  .replace(/\/+$/, "")
  .replace(/\/api$/i, "");

export function resolveApiAssetUrl(reference) {
  if (typeof reference !== "string" || !reference.trim()) return null;

  const value = reference.trim();
  if (/^https?:\/\//i.test(value)) return value;
  if (value.startsWith("//")) return `https:${value}`;

  const relativePath = value.replace(/^\/+/, "");
  if (value.startsWith("/")) return `${API_BASE_URL}/${relativePath}`;
  if (relativePath.startsWith("images/") || relativePath.startsWith("api/images/")) {
    return `${API_BASE_URL}/${relativePath}`;
  }
  if (relativePath.includes("/")) return `${API_BASE_URL}/images/${relativePath}`;
  return `${API_BASE_URL}/api/images/${encodeURIComponent(relativePath)}`;
}

export async function apiRequest(path, { method = "GET", body, headers = {}, ...options } = {}) {
  const requestHeaders = new Headers(headers);
  let requestBody = body;

  if (body !== undefined && !(body instanceof FormData) && typeof body !== "string") {
    requestHeaders.set("Content-Type", "application/json");
    requestBody = JSON.stringify(body);
  }

  let response;
  try {
    response = await fetch(`${API_BASE_URL}${path}`, {
      ...options,
      method,
      credentials: "include",
      headers: requestHeaders,
      body: requestBody,
    });
  } catch {
    throw new Error("Unable to reach the server. Check your connection and try again.");
  }

  const responseText = await response.text();
  let payload = {};
  if (responseText) {
    try {
      payload = JSON.parse(responseText);
    } catch {
      payload = { message: responseText };
    }
  }

  if (!response.ok) {
    const validation = payload.errors?.map((error) => error.msg).filter(Boolean).join(" ");
    const error = new Error(validation || payload.message || payload.error || "The request could not be completed.");
    error.status = response.status;
    throw error;
  }

  return payload;
}

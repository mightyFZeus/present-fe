import axios from "axios";

export function getApiOrigin(): string | undefined {
  try {
    const value = process.env.NEXT_PUBLIC_API_BASE_URL?.trim();
    if (!value) return undefined;
    const url = new URL(value);
    if ((url.protocol !== "http:" && url.protocol !== "https:") ||
        url.username || url.password || url.search || url.hash ||
        url.pathname !== "/") return undefined;
    // Both sites share a Worker. Keep existing sessions on the API that issued their cookies.
    const pageOrigin = typeof window === "undefined" ? undefined : window.location?.origin;
    if (url.origin === "https://api.klydie.com" &&
        (pageOrigin === "https://prezntly.xyz" || pageOrigin === "https://www.prezntly.xyz")) {
      return "https://api.prezntly.xyz";
    }
    return url.origin;
  } catch {
    return undefined;
  }
}

export const axiosClient = axios.create({
  baseURL: getApiOrigin(),
  timeout: 15_000,
  headers: { Accept: "application/json" },
});

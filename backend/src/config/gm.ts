import path from "node:path";
import { fileURLToPath } from "node:url";
import fs from "node:fs";

const currentDir = path.dirname(fileURLToPath(import.meta.url));
const projectRoot = path.resolve(currentDir, "..", "..", "..");
const fallbackWorkspaceRoot = path.resolve(currentDir, "..", "..", "..", "..");
const cwdWorkspaceRoot = path.resolve(process.cwd(), "..", "..");
const workspaceRoot = fs.existsSync(path.join(cwdWorkspaceRoot, "login")) ? cwdWorkspaceRoot : fallbackWorkspaceRoot;

export const gmCloudProductsUrl =
  process.env.GM_CLOUD_PRODUCTS_URL?.trim() || "https://gmcomponents.onrender.com/backend/products/";

const defaultAssetsRoot = (() => {
  const envAssetsRoot = process.env.GM_ASSETS_ROOT?.trim();
  if (envAssetsRoot) {
    return path.resolve(envAssetsRoot);
  }

  const localProjectAssets = path.join(projectRoot, "src", "assets");
  if (fs.existsSync(localProjectAssets)) {
    return localProjectAssets;
  }

  const legacyLoginAssets = path.join(workspaceRoot, "login", "src", "assets");
  if (fs.existsSync(legacyLoginAssets)) {
    return legacyLoginAssets;
  }

  return localProjectAssets;
})();

export const gmAssetsRoot = path.resolve(defaultAssetsRoot);

export const gmPublicBaseUrl = (process.env.GM_PUBLIC_BASE_URL?.trim() || "http://localhost:4000").replace(
  /\/$/,
  ""
);

export const gmCatalogCacheMs = Number(process.env.GM_CATALOG_CACHE_MS || 120000);
export const gmCloudTimeoutMs = Number(process.env.GM_CLOUD_TIMEOUT_MS || 8000);

import fs from "node:fs";
import path from "node:path";
import {
  gmAssetsRoot,
  gmCatalogCacheMs,
  gmCloudProductsUrl,
  gmCloudTimeoutMs,
  gmPublicBaseUrl
} from "../config/gm.js";
import { localCatalog } from "../data/localCatalog.js";
import { Product } from "../types/product.js";

type RawProduct = Record<string, unknown>;
type CatalogSource = "cloud" | "cloud-cache" | "local-fallback";

interface CatalogResult {
  products: Product[];
  source: CatalogSource;
}

const categoryFallbackImage: Record<string, string> = {
  "tarjetas graficas": "imagenes/grafica1.webp",
  "memorias ram": "memorias/ram1.png",
  "placas madre": "placas/placa1.png",
  gabinetes: "gabinetes/gabinete1.png",
  procesadores: "procesadores/procesador1.png"
};

const normalize = (value: string) =>
  value
    .normalize("NFD")
    .replace(/\p{Diacritic}/gu, "")
    .toLowerCase()
    .trim();

const isSafeInsideRoot = (root: string, target: string) => {
  const normalizedRoot = path.resolve(root).toLowerCase();
  const normalizedTarget = path.resolve(target).toLowerCase();
  return normalizedTarget === normalizedRoot || normalizedTarget.startsWith(`${normalizedRoot}${path.sep.toLowerCase()}`);
};

export class CatalogService {
  private cacheProducts: Product[] = [];
  private cacheAt = 0;

  async getCatalog(): Promise<CatalogResult> {
    const now = Date.now();
    if (this.cacheProducts.length > 0 && now - this.cacheAt <= gmCatalogCacheMs) {
      return { products: [...this.cacheProducts], source: "cloud-cache" };
    }

    try {
      const cloudProducts = await this.fetchCloudCatalog();
      if (cloudProducts.length > 0) {
        this.cacheProducts = cloudProducts;
        this.cacheAt = now;
        return { products: [...cloudProducts], source: "cloud" };
      }
    } catch {
      if (this.cacheProducts.length > 0) {
        return { products: [...this.cacheProducts], source: "cloud-cache" };
      }
    }

    const fallback = this.mapLocalCatalog();
    return { products: fallback, source: "local-fallback" };
  }

  private async fetchCloudCatalog(): Promise<Product[]> {
    const controller = new AbortController();
    const timeout = setTimeout(() => controller.abort(), gmCloudTimeoutMs);

    try {
      const response = await fetch(gmCloudProductsUrl, {
        method: "GET",
        headers: { Accept: "application/json" },
        signal: controller.signal
      });

      if (!response.ok) {
        throw new Error(`Cloud catalog returned ${response.status}`);
      }

      const data = (await response.json()) as unknown;
      const rows = this.extractRows(data);
      return rows.map((item) => this.mapRawProduct(item)).filter((item): item is Product => item !== null);
    } finally {
      clearTimeout(timeout);
    }
  }

  private extractRows(data: unknown): RawProduct[] {
    if (Array.isArray(data)) {
      return data.filter((item): item is RawProduct => typeof item === "object" && item !== null);
    }

    if (typeof data === "object" && data !== null) {
      const dataObj = data as Record<string, unknown>;
      const nested = dataObj.results ?? dataObj.data ?? dataObj.items;
      if (Array.isArray(nested)) {
        return nested.filter((item): item is RawProduct => typeof item === "object" && item !== null);
      }
    }

    return [];
  }

  private mapRawProduct(raw: RawProduct): Product | null {
    const id = Number(raw.id);
    const precio = Number(raw.precio);
    const stock = Number(raw.stock);
    const categoria = this.normalizeCategory(String(raw.categoria ?? ""));
    const brand = String(raw.nombre ?? "").trim();
    const detalle = String(raw.descripcion ?? "").trim();
    const composedName = this.buildDisplayName(brand, detalle);

    if (!Number.isFinite(id) || !Number.isFinite(precio) || !Number.isFinite(stock) || !categoria || !composedName) {
      return null;
    }

    return {
      id,
      categoria,
      marca: brand || undefined,
      nombre: composedName,
      descripcion: detalle || brand || "Componente sin descripcion disponible.",
      precio,
      stock,
      image: this.resolveImageUrl(String(raw.image ?? ""), categoria)
    };
  }

  private mapLocalCatalog(): Product[] {
    return localCatalog.map((item) => ({
      ...item,
      categoria: this.normalizeCategory(item.categoria),
      marca: item.marca?.trim() || undefined,
      image: this.resolveImageUrl(item.image, item.categoria)
    }));
  }

  private buildDisplayName(brand: string, detail: string) {
    if (!brand && !detail) {
      return "";
    }

    if (!detail) {
      return brand;
    }

    if (!brand) {
      return detail;
    }

    const normalizedBrand = normalize(brand);
    const normalizedDetail = normalize(detail);
    if (normalizedDetail.startsWith(normalizedBrand)) {
      return detail;
    }

    return `${brand} ${detail}`;
  }

  private normalizeCategory(value: string) {
    const text = normalize(value);
    if (text.includes("graf")) return "Tarjetas Graficas";
    if (text.includes("memoria")) return "Memorias RAM";
    if (text.includes("placa")) return "Placas Madre";
    if (text.includes("gabinete")) return "Gabinetes";
    if (text.includes("procesador")) return "Procesadores";
    return value.trim() || "Componentes";
  }

  private resolveImageUrl(imagePath: string, category: string) {
    if (/^https?:\/\//i.test(imagePath)) {
      return imagePath;
    }

    let relativePath = imagePath.trim().replace(/\\/g, "/").replace(/^\/+/, "");
    if (relativePath.startsWith("assets/")) {
      relativePath = relativePath.slice("assets/".length);
    }
    if (relativePath.startsWith("gm-assets/")) {
      relativePath = relativePath.slice("gm-assets/".length);
    }

    if (relativePath) {
      const absolute = path.resolve(gmAssetsRoot, relativePath);
      if (isSafeInsideRoot(gmAssetsRoot, absolute) && fs.existsSync(absolute)) {
        return `${gmPublicBaseUrl}/api/gm-assets/${relativePath}`;
      }
    }

    const fallback = this.getFallbackImage(category);
    return `${gmPublicBaseUrl}/api/gm-assets/${fallback}`;
  }

  private getFallbackImage(category: string) {
    const normalizedCategory = normalize(category);
    return categoryFallbackImage[normalizedCategory] || categoryFallbackImage["tarjetas graficas"];
  }
}

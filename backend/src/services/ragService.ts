import {
  ragChunkOverlap,
  ragChunkSize,
  ragEmbedBatchSize,
  ragEnabled,
  ragQueryTimeoutMs,
  ragTopK,
  voyageApiKey,
  voyageEmbedModel,
  voyageEmbeddingsUrl
} from "../config/rag.js";
import { externalReferenceFacts } from "../data/externalReferenceFacts.js";
import { reportFacts } from "../data/reportFacts.js";
import { RagSearchResult, RagSourceType, RagStatus, RagStoredIndex, RagStoredVector } from "../types/rag.js";
import { CatalogService } from "./catalogService.js";
import { RagPersistenceService } from "./ragPersistenceService.js";
import { buildTechnicalSpecs } from "./technicalSpecsService.js";

interface RagSourceDocument {
  id: string;
  sourceType: RagSourceType;
  text: string;
  metadata: Record<string, string | number | boolean>;
}

const normalize = (value: string) => value.toLowerCase().trim();
const cleanText = (value: string) => normalize(value).replace(/[^a-z0-9\s]/g, " ").replace(/\s+/g, " ").trim();
const tokenize = (value: string) => cleanText(value).split(" ").filter((token) => token.length > 1);

const cosineSimilarity = (left: number[], right: number[]) => {
  if (!left.length || !right.length || left.length !== right.length) return 0;

  let dot = 0;
  let leftNorm = 0;
  let rightNorm = 0;

  for (let i = 0; i < left.length; i += 1) {
    dot += left[i] * right[i];
    leftNorm += left[i] * left[i];
    rightNorm += right[i] * right[i];
  }

  if (leftNorm === 0 || rightNorm === 0) return 0;
  return dot / (Math.sqrt(leftNorm) * Math.sqrt(rightNorm));
};

export class RagService {
  private readonly enabled: boolean;
  private readonly note: string;
  private readonly persistence = new RagPersistenceService();

  private vectors: RagStoredVector[] = [];
  private sourceCount = 0;
  private ready = false;
  private buildPromise: Promise<void> | null = null;

  private metrics = {
    builds: 0,
    queries: 0,
    lastBuildAt: "",
    lastQueryAt: "",
    avgQueryMs: 0,
    lastQueryMs: 0
  };

  constructor(private readonly catalogService: CatalogService) {
    this.enabled = ragEnabled && Boolean(voyageApiKey);
    this.note = this.enabled
      ? "Capa RAG activa con embeddings de Voyage, persistencia en JSON y mezcla de fuentes internas y externas."
      : "Capa RAG en modo standby. Define VOYAGE_API_KEY para activarla.";
  }

  async ensureInitialized() {
    if (!this.enabled) {
      return;
    }

    if (this.ready && this.vectors.length > 0) {
      return;
    }

    const loadedFromDisk = await this.loadStoredIndex();
    if (loadedFromDisk) {
      return;
    }

    if (!this.buildPromise) {
      this.buildPromise = this.rebuildIndex().finally(() => {
        this.buildPromise = null;
      });
    }

    await this.buildPromise;
  }

  async rebuildIndex() {
    if (!this.enabled) {
      this.ready = false;
      this.vectors = [];
      this.sourceCount = 0;
      return;
    }

    const sources = await this.collectSources();
    const chunkRows = sources.flatMap((source) => this.chunkSource(source));

    if (chunkRows.length === 0) {
      const builtAt = new Date().toISOString();
      this.vectors = [];
      this.sourceCount = sources.length;
      this.ready = true;
      this.metrics.builds += 1;
      this.metrics.lastBuildAt = builtAt;
      await this.saveStoredIndex(builtAt);
      return;
    }

    const chunkTexts = chunkRows.map((chunk) => chunk.text);
    const embeddings = await this.embedTexts(chunkTexts);

    this.vectors = chunkRows.map((chunk, index) => ({
      ...chunk,
      embedding: embeddings[index]
    }));

    const builtAt = new Date().toISOString();
    this.sourceCount = sources.length;
    this.ready = true;
    this.metrics.builds += 1;
    this.metrics.lastBuildAt = builtAt;

    await this.saveStoredIndex(builtAt);
  }

  async search(query: string, topK = ragTopK): Promise<RagSearchResult[]> {
    const trimmedQuery = query.trim();
    if (!trimmedQuery) {
      return [];
    }

    const startedAt = Date.now();
    try {
      if (!this.enabled) {
        return this.lexicalFallback(trimmedQuery, topK);
      }

      await this.ensureInitialized();
      if (!this.ready || this.vectors.length === 0) {
        return [];
      }

      const [queryEmbedding] = await this.embedTexts([trimmedQuery]);
      const ranked = this.vectors
        .map((row) => ({
          ...row,
          score: cosineSimilarity(queryEmbedding, row.embedding)
        }))
        .sort((a, b) => b.score - a.score)
        .slice(0, Math.max(1, topK))
        .map<RagSearchResult>((row) => ({
          chunkId: row.chunkId,
          sourceId: row.sourceId,
          sourceType: row.sourceType,
          score: Number(row.score.toFixed(6)),
          text: row.text,
          metadata: row.metadata
        }));

      return ranked;
    } finally {
      const elapsed = Date.now() - startedAt;
      this.metrics.queries += 1;
      this.metrics.lastQueryAt = new Date().toISOString();
      this.metrics.lastQueryMs = elapsed;
      const totalBefore = this.metrics.avgQueryMs * (this.metrics.queries - 1);
      this.metrics.avgQueryMs = Number(((totalBefore + elapsed) / this.metrics.queries).toFixed(2));
    }
  }

  getStatus(): RagStatus {
    return {
      enabled: this.enabled,
      ready: this.ready,
      provider: "voyage",
      model: voyageEmbedModel,
      chunkCount: this.vectors.length,
      sourceCount: this.sourceCount,
      metrics: { ...this.metrics },
      note: this.note
    };
  }

  private async loadStoredIndex() {
    const storedIndex = await this.persistence.load(voyageEmbedModel, ragChunkSize, ragChunkOverlap);
    if (!storedIndex) {
      return false;
    }

    this.vectors = storedIndex.vectors;
    this.sourceCount = storedIndex.sourceCount;
    this.ready = true;
    this.metrics.lastBuildAt = storedIndex.builtAt;
    return true;
  }

  private async saveStoredIndex(builtAt: string) {
    const payload: RagStoredIndex = {
      version: 2,
      provider: "voyage",
      model: voyageEmbedModel,
      chunkSize: ragChunkSize,
      chunkOverlap: ragChunkOverlap,
      builtAt,
      sourceCount: this.sourceCount,
      chunkCount: this.vectors.length,
      vectors: this.vectors
    };

    await this.persistence.save(payload);
  }

  private async collectSources(): Promise<RagSourceDocument[]> {
    const catalogSnapshot = await this.catalogService.getCatalog();

    const reportSources: RagSourceDocument[] = Object.entries(reportFacts).map(([key, value]) => ({
      id: `report:${key}`,
      sourceType: "report",
      text: `Informe GM-COMPONENTS - ${key}: ${value}`,
      metadata: { domain: "report", key }
    }));

    const catalogSources: RagSourceDocument[] = catalogSnapshot.products.map((product) => {
      const specs = buildTechnicalSpecs(product).join(" | ");
      const catalogText = [
        `Catalogo GM-COMPONENTS`,
        `ID: ${product.id}`,
        `Categoria: ${product.categoria}`,
        `Marca: ${product.marca || "No especificada"}`,
        `Nombre: ${product.nombre}`,
        `Descripcion: ${product.descripcion}`,
        `Precio: ${product.precio} CLP`,
        `Stock: ${product.stock}`,
        `Especificaciones: ${specs}`
      ].join(". ");

      return {
        id: `catalog:${product.id}`,
        sourceType: "catalog" as const,
        text: catalogText,
        metadata: {
          domain: "catalog",
          productId: product.id,
          category: product.categoria,
          brand: product.marca || "",
          price: product.precio,
          stock: product.stock
        }
      };
    });

    const externalSources: RagSourceDocument[] = externalReferenceFacts.map((reference) => ({
      id: `external:${reference.id}`,
      sourceType: "external",
      text: [
        "Referencia externa para GM-COMPONENTS",
        `Fuente: ${reference.sourceName}`,
        `URL: ${reference.sourceUrl}`,
        `Titulo: ${reference.title}`,
        `Resumen: ${reference.summary}`,
        `Contenido: ${reference.content}`,
        `Etiquetas: ${reference.tags.join(", ")}`
      ].join(". "),
      metadata: {
        domain: "external",
        sourceName: reference.sourceName,
        sourceUrl: reference.sourceUrl,
        title: reference.title,
        tags: reference.tags.join(", ")
      }
    }));

    return [...reportSources, ...catalogSources, ...externalSources];
  }

  private chunkSource(source: RagSourceDocument) {
    const chunks: Array<{
      chunkId: string;
      sourceId: string;
      sourceType: RagSourceType;
      text: string;
      metadata: Record<string, string | number | boolean>;
    }> = [];

    const text = source.text.trim();
    if (!text) {
      return chunks;
    }

    let start = 0;
    let chunkIndex = 0;
    const overlap = Math.min(ragChunkOverlap, Math.max(0, ragChunkSize - 1));

    while (start < text.length) {
      const end = Math.min(text.length, start + ragChunkSize);
      const chunkText = text.slice(start, end).trim();
      if (chunkText) {
        chunks.push({
          chunkId: `${source.id}:chunk:${chunkIndex}`,
          sourceId: source.id,
          sourceType: source.sourceType,
          text: chunkText,
          metadata: {
            ...source.metadata,
            chunkIndex
          }
        });
      }

      if (end >= text.length) {
        break;
      }

      start = Math.max(0, end - overlap);
      chunkIndex += 1;
    }

    return chunks;
  }

  private async embedTexts(inputTexts: string[]) {
    if (!this.enabled) {
      return inputTexts.map(() => []);
    }

    const embeddings: number[][] = [];
    for (let offset = 0; offset < inputTexts.length; offset += ragEmbedBatchSize) {
      const batch = inputTexts.slice(offset, offset + ragEmbedBatchSize);
      const batchEmbeddings = await this.embedBatch(batch);
      embeddings.push(...batchEmbeddings);
    }
    return embeddings;
  }

  private async embedBatch(batch: string[]) {
    const controller = new AbortController();
    const timeout = setTimeout(() => controller.abort(), ragQueryTimeoutMs);

    try {
      const response = await fetch(voyageEmbeddingsUrl, {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          Authorization: `Bearer ${voyageApiKey}`
        },
        body: JSON.stringify({
          model: voyageEmbedModel,
          input: batch
        }),
        signal: controller.signal
      });

      if (!response.ok) {
        const details = await response.text();
        throw new Error(`Voyage embeddings error ${response.status}: ${details}`);
      }

      const payload = (await response.json()) as {
        data?: Array<{ embedding?: number[]; index?: number }>;
        embeddings?: number[][];
      };

      if (Array.isArray(payload.embeddings) && payload.embeddings.length === batch.length) {
        return payload.embeddings;
      }

      const rows = Array.isArray(payload.data) ? payload.data : [];
      const normalizedRows = rows
        .filter((row): row is { embedding: number[]; index: number } => Array.isArray(row.embedding))
        .sort((a, b) => (a.index || 0) - (b.index || 0));

      if (normalizedRows.length !== batch.length) {
        throw new Error("Voyage embeddings returned an unexpected vector count.");
      }

      return normalizedRows.map((row) => row.embedding);
    } finally {
      clearTimeout(timeout);
    }
  }

  private lexicalFallback(query: string, topK: number): RagSearchResult[] {
    const queryTokens = tokenize(query);
    if (queryTokens.length === 0 || this.vectors.length === 0) {
      return [];
    }

    return this.vectors
      .map((row) => {
        const rowTokens = tokenize(row.text);
        const overlapCount = queryTokens.filter((token) => rowTokens.includes(token)).length;
        const score = overlapCount / queryTokens.length;
        return { row, score };
      })
      .filter((entry) => entry.score > 0)
      .sort((a, b) => b.score - a.score)
      .slice(0, Math.max(1, topK))
      .map(({ row, score }) => ({
        chunkId: row.chunkId,
        sourceId: row.sourceId,
        sourceType: row.sourceType,
        score: Number(score.toFixed(6)),
        text: row.text,
        metadata: row.metadata
      }));
  }
}

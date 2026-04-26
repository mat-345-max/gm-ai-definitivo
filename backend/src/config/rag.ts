import path from "node:path";

const readPositiveInt = (rawValue: string | undefined, fallbackValue: number) => {
  const parsed = Number.parseInt(String(rawValue || ""), 10);
  return Number.isFinite(parsed) && parsed > 0 ? parsed : fallbackValue;
};

export const ragEnabled = String(process.env.RAG_ENABLED || "true").toLowerCase() !== "false";
export const voyageApiKey = String(process.env.VOYAGE_API_KEY || "").trim();
export const voyageEmbedModel = String(process.env.VOYAGE_EMBED_MODEL || "voyage-3-lite").trim();
export const voyageEmbeddingsUrl = String(process.env.VOYAGE_EMBED_URL || "https://api.voyageai.com/v1/embeddings").trim();

export const ragChunkSize = readPositiveInt(process.env.RAG_CHUNK_SIZE, 520);
export const ragChunkOverlap = readPositiveInt(process.env.RAG_CHUNK_OVERLAP, 80);
export const ragTopK = readPositiveInt(process.env.RAG_TOP_K, 5);
export const ragEmbedBatchSize = readPositiveInt(process.env.RAG_EMBED_BATCH_SIZE, 32);
export const ragQueryTimeoutMs = readPositiveInt(process.env.RAG_QUERY_TIMEOUT_MS, 12000);

export const ragIndexDir = String(process.env.RAG_INDEX_DIR || "RAG/data").trim();
export const ragIndexFilename = String(process.env.RAG_INDEX_FILENAME || "recommendations.index.json").trim();
export const ragIndexPath = path.resolve(process.cwd(), ragIndexDir, ragIndexFilename);

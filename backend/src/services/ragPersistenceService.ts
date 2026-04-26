import fs from "node:fs/promises";
import path from "node:path";
import { ragIndexPath } from "../config/rag.js";
import { RagStoredIndex } from "../types/rag.js";

export class RagPersistenceService {
  constructor(private readonly indexPath = ragIndexPath) {}

  async load(expectedModel: string, expectedChunkSize: number, expectedChunkOverlap: number): Promise<RagStoredIndex | null> {
    try {
      const raw = await fs.readFile(this.indexPath, "utf8");
      const parsed = JSON.parse(raw) as RagStoredIndex;

      if (!this.isValidIndex(parsed)) return null;
      if (parsed.model !== expectedModel) return null;
      if (parsed.chunkSize !== expectedChunkSize) return null;
      if (parsed.chunkOverlap !== expectedChunkOverlap) return null;

      return parsed;
    } catch {
      return null;
    }
  }

  async save(index: RagStoredIndex) {
    await fs.mkdir(path.dirname(this.indexPath), { recursive: true });
    await fs.writeFile(this.indexPath, JSON.stringify(index, null, 2), "utf8");
  }

  getPath() {
    return this.indexPath;
  }

  private isValidIndex(input: unknown): input is RagStoredIndex {
    if (!input || typeof input !== "object") return false;
    const candidate = input as RagStoredIndex;

    return (
      candidate.version === 2 &&
      candidate.provider === "voyage" &&
      typeof candidate.model === "string" &&
      Number.isFinite(candidate.chunkSize) &&
      Number.isFinite(candidate.chunkOverlap) &&
      typeof candidate.builtAt === "string" &&
      Number.isFinite(candidate.sourceCount) &&
      Number.isFinite(candidate.chunkCount) &&
      Array.isArray(candidate.vectors)
    );
  }
}

export type RagSourceType = "catalog" | "report" | "external";

export interface RagStoredVector {
  chunkId: string;
  sourceId: string;
  sourceType: RagSourceType;
  text: string;
  embedding: number[];
  metadata: Record<string, string | number | boolean>;
}

export interface RagStoredIndex {
  version: 2;
  provider: "voyage";
  model: string;
  chunkSize: number;
  chunkOverlap: number;
  builtAt: string;
  sourceCount: number;
  chunkCount: number;
  vectors: RagStoredVector[];
}

export interface RagSearchResult {
  chunkId: string;
  sourceId: string;
  sourceType: RagSourceType;
  score: number;
  text: string;
  metadata: Record<string, string | number | boolean>;
}

export interface RagStatus {
  enabled: boolean;
  ready: boolean;
  provider: "voyage";
  model: string;
  chunkCount: number;
  sourceCount: number;
  metrics: {
    builds: number;
    queries: number;
    lastBuildAt: string;
    lastQueryAt: string;
    avgQueryMs: number;
    lastQueryMs: number;
  };
  note: string;
}

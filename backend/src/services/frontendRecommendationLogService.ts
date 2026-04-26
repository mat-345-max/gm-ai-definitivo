import { getMongoCollection, mongoEnabled } from "../config/mongo.js";

export interface FrontendRecommendationLogInput {
  sessionId?: string;
  event?: string;
  timestamp?: string;
  payload?: Record<string, unknown>;
}

interface FrontendRecommendationLogDocument {
  source: "frontend";
  type: "recommendation-frontend-event";
  createdAt: Date;
  sessionId: string;
  event: string;
  timestamp: string;
  payload: Record<string, unknown>;
  meta: {
    ip?: string;
    userAgent?: string;
  };
}

function sanitizeForMongo<T>(value: T): T {
  return JSON.parse(JSON.stringify(value ?? {}));
}

export class FrontendRecommendationLogService {
  async save(input: FrontendRecommendationLogInput, meta?: { ip?: string; userAgent?: string }) {
    if (!mongoEnabled) {
      console.warn("Frontend log skipped: mongoEnabled=false");
      return false;
    }

    const collection = await getMongoCollection<FrontendRecommendationLogDocument>();
    if (!collection) {
      console.warn("Frontend log skipped: collection=null");
      return false;
    }

    const documentToInsert: FrontendRecommendationLogDocument = {
      source: "frontend",
      type: "recommendation-frontend-event",
      createdAt: new Date(),
      sessionId: String(input.sessionId || "unknown"),
      event: String(input.event || "unknown"),
      timestamp: String(input.timestamp || new Date().toISOString()),
      payload: sanitizeForMongo(input.payload || {}),
      meta: {
        ip: meta?.ip || "",
        userAgent: meta?.userAgent || ""
      }
    };

    const result = await collection.insertOne(documentToInsert);

    console.log("Frontend recommendation log inserted:", {
      insertedId: result.insertedId,
      event: documentToInsert.event,
      sessionId: documentToInsert.sessionId
    });

    return true;
  }
}

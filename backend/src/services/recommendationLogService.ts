import { mongoEnabled, getMongoCollection } from "../config/mongo.js";
import { RecommendationInput, RecommendationResponse } from "../types/chat.js";
import { Product } from "../types/product.js";

interface RecommendationLogDocument {
  type: "recommendation-chat" | "recommendation-error";
  createdAt: Date;
  request: {
    message: string;
    budget?: number;
    step?: string;
    state?: RecommendationInput["state"];
  };
  response?: {
    mode?: string;
    answer?: string;
    nextStep?: string;
    confidence?: number;
    aiContext?: {
      ragHits?: number;
      llmUsed?: boolean;
    };
    suggestions?: Array<{
      id: number;
      nombre: string;
      marca?: string;
      categoria: string;
      precio: number;
      stock: number;
      rankLabel?: string;
    }>;
  };
  error?: {
    message: string;
  };
}

type RecommendationResponseWithMeta = RecommendationResponse & {
  confidence?: number;
  aiContext?: {
    ragHits?: number;
    llmUsed?: boolean;
  };
};

export class RecommendationLogService {
  isEnabled() {
    return mongoEnabled;
  }

  async logSuccess(input: RecommendationInput, response: RecommendationResponseWithMeta) {
    if (!mongoEnabled) {
      return;
    }

    const collection = await getMongoCollection<RecommendationLogDocument>();
    if (!collection) {
      return;
    }

    await collection.insertOne({
      type: "recommendation-chat",
      createdAt: new Date(),
      request: {
        message: input.message || "",
        budget: input.budget,
        step: input.step,
        state: input.state
      },
      response: {
        mode: response.mode,
        answer: response.answer,
        nextStep: response.nextStep,
        confidence: response.confidence,
        aiContext: response.aiContext,
        suggestions: this.mapSuggestions(response.suggestions || [])
      }
    });
  }

  async logError(input: RecommendationInput, errorMessage: string) {
    if (!mongoEnabled) {
      return;
    }

    const collection = await getMongoCollection<RecommendationLogDocument>();
    if (!collection) {
      return;
    }

    await collection.insertOne({
      type: "recommendation-error",
      createdAt: new Date(),
      request: {
        message: input.message || "",
        budget: input.budget,
        step: input.step,
        state: input.state
      },
      error: {
        message: errorMessage
      }
    });
  }

  private mapSuggestions(suggestions: Product[]) {
    return suggestions.slice(0, 5).map((product) => ({
      id: product.id,
      nombre: product.nombre,
      marca: product.marca,
      categoria: product.categoria,
      precio: product.precio,
      stock: product.stock,
      rankLabel: product.rankLabel
    }));
  }
}

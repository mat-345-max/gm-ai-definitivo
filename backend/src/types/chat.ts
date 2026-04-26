import { Product } from "./product.js";

export type RecommendationStep = "initial" | "category" | "brand" | "use" | "priority" | "done";

export interface RecommendationState {
  baseRequest: string;
  budget?: number;
  category?: string;
  preferredBrand?: string;
  anyBrand?: boolean;
  useCase?: string;
  priority?: string;
}

export interface RecommendationInput {
  message: string;
  budget?: number;
  useCase?: string;
  priority?: string;
  preferredBrand?: string;
  userEmail?: string;
  step?: RecommendationStep;
  state?: RecommendationState;
}

export interface RecommendationResponse {
  mode: "question" | "result";
  answer: string;
  suggestions: Product[];
  nextStep?: RecommendationStep;
  quickOptions?: string[];
  state: RecommendationState;
}

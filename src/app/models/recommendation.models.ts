export interface ProductSuggestion {
  id: number;
  categoria: string;
  nombre: string;
  marca?: string;
  descripcion: string;
  precio: number;
  stock: number;
  image: string;
  specs?: string[];
  recommendationNote?: string;
  rankLabel?: string;
}

export type RecommendationStep = 'initial' | 'category' | 'brand' | 'use' | 'priority' | 'done';

export interface RecommendationState {
  baseRequest: string;
  budget?: number;
  category?: string;
  preferredBrand?: string;
  anyBrand?: boolean;
  useCase?: string;
  priority?: string;
}

export interface RecommendationRequest {
  message: string;
  budget?: number;
  step?: RecommendationStep;
  state?: RecommendationState;
}

export interface RecommendationResponse {
  mode: 'question' | 'result';
  answer: string;
  suggestions: ProductSuggestion[];
  nextStep?: RecommendationStep;
  quickOptions?: string[];
  state: RecommendationState;
  confidence?: number;
  aiContext?: {
    ragHits?: number;
    llmUsed?: boolean;
  };
}

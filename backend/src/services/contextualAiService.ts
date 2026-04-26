import { RecommendationState } from "../types/chat.js";
import { Product } from "../types/product.js";
import { GroqService } from "./groqService.js";
import { buildRecommendationPrompt } from "./promptService.js";
import { RagService } from "./ragService.js";

interface RecommendationEnhancementResult {
  answer: string;
  ragHits: number;
  llmUsed: boolean;
}

export class ContextualAiService {
  constructor(
    private readonly ragService: RagService,
    private readonly groqService: GroqService
  ) {}

  async primeRetrieval(query: string) {
    const trimmedQuery = query.trim();
    if (!trimmedQuery) {
      return;
    }

    await this.safeRagSearch(trimmedQuery);
  }

  async enhanceRecommendation(
    question: string,
    state: RecommendationState,
    baseAnswer: string,
    suggestions: Product[]
  ): Promise<RecommendationEnhancementResult> {
    const ragQuery = [question, state.category, state.preferredBrand, state.useCase, state.priority].filter(Boolean).join(" ");
    const ragResults = await this.safeRagSearch(ragQuery);

    if (!this.groqService.isEnabled()) {
      return { answer: baseAnswer, ragHits: ragResults.length, llmUsed: false };
    }

    try {
      const prompt = buildRecommendationPrompt(question, state, baseAnswer, suggestions, ragResults);
      const answer = await this.groqService.complete([
        { role: "system", content: prompt.systemPrompt },
        { role: "user", content: prompt.userPrompt }
      ]);

      return { answer: answer || baseAnswer, ragHits: ragResults.length, llmUsed: true };
    } catch {
      return { answer: baseAnswer, ragHits: ragResults.length, llmUsed: false };
    }
  }

  getStatus() {
    return {
      rag: this.ragService.getStatus(),
      groq: this.groqService.getStatus()
    };
  }

  private async safeRagSearch(query: string) {
    try {
      return await this.ragService.search(query);
    } catch {
      return [];
    }
  }
}

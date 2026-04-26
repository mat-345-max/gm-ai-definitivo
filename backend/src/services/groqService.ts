import { groqApiKey, groqChatUrl, groqMaxTokens, groqModel, groqTimeoutMs } from "../config/groq.js";
import { GroqMessage, GroqStatus } from "../types/llm.js";

export class GroqService {
  private readonly enabled = Boolean(groqApiKey);
  private readonly note = this.enabled
    ? "Capa LLM activa con Groq."
    : "Capa LLM en modo fallback. Define GROQ_API_KEY para activarla.";

  private metrics = {
    calls: 0,
    failures: 0,
    lastCallAt: "",
    avgLatencyMs: 0,
    lastLatencyMs: 0
  };

  isEnabled() {
    return this.enabled;
  }

  async complete(messages: GroqMessage[]) {
    if (!this.enabled) {
      throw new Error("Groq is not configured.");
    }

    const startedAt = Date.now();
    const controller = new AbortController();
    const timeout = setTimeout(() => controller.abort(), groqTimeoutMs);

    try {
      const response = await fetch(groqChatUrl, {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          Authorization: `Bearer ${groqApiKey}`
        },
        body: JSON.stringify({
          model: groqModel,
          messages,
          temperature: 0.2,
          max_tokens: groqMaxTokens
        }),
        signal: controller.signal
      });

      if (!response.ok) {
        const details = await response.text();
        this.metrics.failures += 1;
        throw new Error(`Groq error ${response.status}: ${details}`);
      }

      const payload = (await response.json()) as {
        choices?: Array<{ message?: { content?: string } }>;
      };

      const content = payload.choices?.[0]?.message?.content?.trim();
      if (!content) {
        this.metrics.failures += 1;
        throw new Error("Groq returned an empty response.");
      }

      return content;
    } finally {
      clearTimeout(timeout);
      const elapsed = Date.now() - startedAt;
      this.metrics.calls += 1;
      this.metrics.lastCallAt = new Date().toISOString();
      this.metrics.lastLatencyMs = elapsed;
      const totalBefore = this.metrics.avgLatencyMs * (this.metrics.calls - 1);
      this.metrics.avgLatencyMs = Number(((totalBefore + elapsed) / this.metrics.calls).toFixed(2));
    }
  }

  getStatus(): GroqStatus {
    return {
      enabled: this.enabled,
      provider: "groq",
      model: groqModel,
      metrics: { ...this.metrics },
      note: this.note
    };
  }
}


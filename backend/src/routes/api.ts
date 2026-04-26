import { Router } from "express";
import { CatalogService } from "../services/catalogService.js";
import { ContextualAiService } from "../services/contextualAiService.js";
import { GroqService } from "../services/groqService.js";
import { RagService } from "../services/ragService.js";
import { RecommendationService } from "../services/recommendationService.js";
import { RecommendationInput } from "../types/chat.js";
import { RecommendationLogService } from "../services/recommendationLogService.js";
import { FrontendRecommendationLogService } from "../services/frontendRecommendationLogService.js";
import type { FrontendRecommendationLogInput } from "../services/frontendRecommendationLogService.js";



const catalogService = new CatalogService();
const recommendationService = new RecommendationService(catalogService);
const ragService = new RagService(catalogService);
const groqService = new GroqService();
const contextualAiService = new ContextualAiService(ragService, groqService);
const recommendationLogService = new RecommendationLogService();
const frontendRecommendationLogService = new FrontendRecommendationLogService();


export const apiRouter = Router();

apiRouter.get("/health", (_req, res) => {
  res.json({ ok: true, service: "gm-ai-assistant-backend" });
});

apiRouter.get("/rag/status", (_req, res) => {
  res.json(ragService.getStatus());
});

apiRouter.get("/ai/status", (_req, res) => {
  res.json(contextualAiService.getStatus());
});

apiRouter.post("/rag/rebuild", async (_req, res) => {
  try {
    await ragService.rebuildIndex();
    res.json({ ok: true, status: ragService.getStatus() });
  } catch (error) {
    res.status(500).json({
      ok: false,
      error: error instanceof Error ? error.message : "RAG rebuild failed",
      status: ragService.getStatus()
    });
  }
});

apiRouter.post("/rag/search", async (req, res) => {
  const rawQuery = String(req.body?.query || "");
  const parsedTopK = Number.parseInt(String(req.body?.topK || ""), 10);
  const topK = Number.isFinite(parsedTopK) && parsedTopK > 0 ? Math.min(parsedTopK, 20) : 5;

  try {
    const results = await ragService.search(rawQuery, topK);
    res.json({
      query: rawQuery,
      topK,
      results,
      status: ragService.getStatus()
    });
  } catch (error) {
    res.status(500).json({
      query: rawQuery,
      results: [],
      error: error instanceof Error ? error.message : "RAG search failed",
      status: ragService.getStatus()
    });
  }
});
apiRouter.post("/recommendations/frontend-log", async (req, res) => {
  try {
    const body = (req.body || {}) as FrontendRecommendationLogInput;

    console.log("Frontend log request received:", {
      event: body.event,
      sessionId: body.sessionId,
      timestamp: body.timestamp
    });

    const saved = await frontendRecommendationLogService.save(body, {
      ip: req.ip,
      userAgent: req.get("user-agent") || ""
    });

    res.json({ ok: true, saved });
  } catch (error) {
    console.error("Frontend log route error:", error);

    res.status(500).json({
      ok: false,
      error: error instanceof Error ? error.message : "frontend_log_failed"
    });
  }
});



apiRouter.post("/recommendations/chat", async (req, res) => {
  const body = req.body as RecommendationInput;

  try {
    const result = await recommendationService.getRecommendations(body);

    if (result.mode !== "result") {
      void contextualAiService.primeRetrieval(body.message || result.state.baseRequest || "").catch(() => undefined);

      const questionPayload = {
        ...result,
        confidence: 0.9
      };

      void recommendationLogService.logSuccess(body, questionPayload).catch(() => undefined);

      res.json(questionPayload);
      return;
    }

    const enhanced = await contextualAiService.enhanceRecommendation(
      body.message || result.state.baseRequest || "",
      result.state,
      result.answer,
      result.suggestions
    );

    const finalPayload = {
      ...result,
      answer: enhanced.answer,
      confidence: enhanced.llmUsed ? 0.94 : 0.9,
      aiContext: {
        ragHits: enhanced.ragHits,
        llmUsed: enhanced.llmUsed
      }
    };

    void recommendationLogService.logSuccess(body, finalPayload).catch(() => undefined);

    res.json(finalPayload);
  } catch (error) {
    const fallbackPayload = {
      mode: "result" as const,
      answer:
        "Recomendacion para GM-COMPONENTS\n\nResumen\nNo se pudo generar la recomendacion en este intento. Vuelve a intentarlo con el mismo texto.",
      suggestions: [],
      nextStep: "done" as const,
      quickOptions: [],
      state: { baseRequest: req.body?.state?.baseRequest || req.body?.message || "" },
      confidence: 0.3
    };

    void recommendationLogService
      .logError(body, error instanceof Error ? error.message : "recommendation_route_error")
      .catch(() => undefined);

    res.json(fallbackPayload);
  }
});


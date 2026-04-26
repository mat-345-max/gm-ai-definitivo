import { Product } from "../types/product.js";
import { RagSearchResult } from "../types/rag.js";
import { RecommendationState } from "../types/chat.js";

const contextBlock = (items: RagSearchResult[]) =>
  items.length === 0
    ? "Sin contexto adicional recuperado."
    : items
        .map((item, index) => {
          const sourceLabel =
            item.sourceType === "catalog" ? "catalogo" : item.sourceType === "report" ? "informe" : "fuente externa";
          return `[${index + 1}] fuente=${sourceLabel} score=${item.score}\n${item.text}`;
        })
        .join("\n\n");

const productBlock = (products: Product[]) =>
  products.length === 0
    ? "Sin productos sugeridos."
    : products
        .map(
          (product, index) =>
            `${index + 1}. ${product.nombre} | marca=${product.marca || "sin marca"} | categoria=${product.categoria} | precio=${product.precio} | stock=${product.stock}`
        )
        .join("\n");

export const buildRecommendationPrompt = (
  question: string,
  state: RecommendationState,
  baseAnswer: string,
  suggestions: Product[],
  ragItems: RagSearchResult[]
) => ({
  systemPrompt: [
    "Eres el asistente de recomendaciones de GM-COMPONENTS.",
    "No puedes cambiar productos, orden, precios, stock, categoria, marca ni prioridad ya calculados por el sistema.",
    "Solo puedes mejorar la redaccion final para que sea mas clara y profesional.",
    "Debes mantener las restricciones del caso: foco en catalogo actual, recomendaciones precisas y sin inventar datos.",
    "No agregues componentes fuera de la lista entregada."
  ].join(" "),
  userPrompt: [
    `Consulta original del usuario:\n${question}`,
    "",
    `Estado de recomendacion:\n${JSON.stringify(state, null, 2)}`,
    "",
    `Productos ya rankeados por el sistema:\n${productBlock(suggestions)}`,
    "",
    `Respuesta base validada:\n${baseAnswer}`,
    "",
    `Contexto recuperado por RAG:\n${contextBlock(ragItems)}`,
    "",
    "Tarea: mejora la explicacion final conservando intacta la decision del sistema."
  ].join("\n")
});

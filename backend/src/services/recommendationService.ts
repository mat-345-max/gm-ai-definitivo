import { RecommendationInput, RecommendationResponse, RecommendationState } from "../types/chat.js";
import { localCatalog } from "../data/localCatalog.js";
import { Product } from "../types/product.js";
import { CatalogService } from "./catalogService.js";
import { buildTechnicalSpecs } from "./technicalSpecsService.js";

const removeDiacritics = (value: string) => value.normalize("NFD").replace(/[\u0300-\u036f]/g, "");
const normalize = (value: string) => removeDiacritics(value).toLowerCase().trim();
const cleanText = (value: string) => normalize(value).replace(/[^a-z0-9\s]/g, " ").replace(/\s+/g, " ").trim();
const tokenize = (value: string) => cleanText(value).split(" ").filter((token) => token.length > 1);

const categoryKeywords: Record<string, string[]> = {
  "Tarjetas Graficas": ["grafica", "graficas", "gpu", "video", "rtx", "radeon", "rx", "nvidia", "amd", "4k"],
  "Memorias RAM": ["ram", "memoria", "ddr4", "ddr5", "dimm"],
  "Placas Madre": ["placa", "motherboard", "z690", "z790", "x570", "b550", "wifi"],
  Gabinetes: ["gabinete", "case", "tower", "chasis"],
  Procesadores: ["procesador", "cpu", "ryzen", "intel", "core", "hilos"]
};

const categoryAliases: Record<string, string[]> = {
  "Tarjetas Graficas": ["tarjeta grafica", "tarjetas graficas", "grafica", "graficas", "gpu", "rtx", "radeon"],
  "Memorias RAM": ["memoria ram", "memorias ram", "ram", "ddr4", "ddr5", "dimm"],
  "Placas Madre": ["placa madre", "placas madre", "tarjeta madre", "motherboard"],
  Gabinetes: ["gabinete", "gabinetes", "case", "chasis"],
  Procesadores: ["procesador", "procesadores", "cpu", "ryzen", "intel core", "core i"]
};

const noPreferenceKeywords = [
  "sin preferencia",
  "sin marca",
  "ninguna",
  "cualquiera",
  "me da igual",
  "me da lo mismo",
  "da igual",
  "da lo mismo",
  "no tengo",
  "general",
  "sin filtro"
];

const unsupportedComponentKeywords = [
  "fuente",
  "fuente de poder",
  "power supply",
  "psu",
  "ssd",
  "nvme",
  "sata",
  "hdd",
  "disco duro",
  "disco",
  "almacenamiento",
  "cooler",
  "refrigeracion",
  "ventilador",
  "watercooling",
  "monitor",
  "teclado",
  "mouse",
  "parlante",
  "webcam"
];

const useCaseKeywords: Record<string, string[]> = {
  gaming: ["gaming", "jugar", "juegos", "gamer", "4k", "fps", "stream"],
  oficina: ["oficina", "trabajo", "word", "excel", "navegar", "estudio", "basico"],
  edicion: ["edicion", "video", "render", "premiere", "after", "produccion"],
  "diseno grafico": ["diseno", "diseno grafico", "photoshop", "illustrator", "creativo"],
  general: ["general", "normal", "todo", "mixto", "comun"]
};

const priorityKeywords: Record<string, string[]> = {
  calidad: ["calidad", "potencia", "rendimiento", "maximo", "premium", "alto rendimiento"],
  precio: ["precio", "barato", "economico", "ahorro", "mas barato", "bajo costo"],
  "calidad/precio": ["calidad precio", "calidad/precio", "equilibrado", "balance", "balanceado", "mejor valor"]
};

const categoryChoices = ["Tarjetas Graficas", "Procesadores", "Memorias RAM", "Placas Madre", "Gabinetes"];
const useCaseChoices = ["Gaming", "Oficina", "Edicion", "Diseno grafico", "General"];
const priorityChoices = ["Calidad", "Precio", "Calidad/Precio"];

const ordinalLabels = ["mejor", "segundo", "tercer", "cuarto", "quinto"];

const gpuPerformance: Record<string, number> = {
  "rx 7900 xt": 99,
  "rtx 4070 super": 95,
  "rtx 3080 ti": 93,
  "rx 7800 xt": 92,
  "rx 7700 xt": 88,
  "rtx 4060": 84,
  "rx 7600 xt": 82,
  "rtx 3060": 78
};

const cpuPerformance: Record<string, number> = {
  "core i9-13900k": 98,
  "ryzen 9 7950x": 97,
  "core i7-13700k": 92,
  "ryzen 7 7700x": 88,
  "core i5-13600k": 83,
  "ryzen 5 7600x": 80,
  "ryzen 6 pro": 58
};

const motherboardPerformance: Record<string, number> = {
  "z790": 96,
  "z690": 92,
  "x570": 88,
  "z590": 84,
  "b550": 76
};

const cabinetPerformance: Record<string, number> = {
  "obsidian series 500d rgb se": 92,
  "mastercase h500m": 91,
  "pc-o11 dynamic": 90,
  "dark base 700": 88,
  "h510 elite": 86,
  "eclipse p500a drgb": 85,
  "tower 500": 84,
  "meshify c": 82,
  "df600 flux": 80,
  "303": 78
};

const levenshtein = (a: string, b: string) => {
  if (a === b) return 0;
  if (!a.length) return b.length;
  if (!b.length) return a.length;

  const dp = Array.from({ length: a.length + 1 }, () => Array<number>(b.length + 1).fill(0));
  for (let i = 0; i <= a.length; i += 1) dp[i][0] = i;
  for (let j = 0; j <= b.length; j += 1) dp[0][j] = j;

  for (let i = 1; i <= a.length; i += 1) {
    for (let j = 1; j <= b.length; j += 1) {
      const cost = a[i - 1] === b[j - 1] ? 0 : 1;
      dp[i][j] = Math.min(dp[i - 1][j] + 1, dp[i][j - 1] + 1, dp[i - 1][j - 1] + cost);
    }
  }

  return dp[a.length][b.length];
};

const tokenMatch = (token: string, keyword: string) => {
  if (!token || !keyword) return false;
  if (token === keyword) return true;
  if ((token.includes(keyword) || keyword.includes(token)) && token.length >= 3 && keyword.length >= 3) return true;
  const maxLen = Math.max(token.length, keyword.length);
  const distance = levenshtein(token, keyword);
  return maxLen <= 5 ? distance <= 1 : distance <= 2;
};

const productCategory = (product: Product) => cleanText(product.categoria);
const productBrand = (product: Product) => cleanText(product.marca || "");
const copiedCatalogCategory = (product: Product) => cleanText(product.categoria);

export class RecommendationService {
  constructor(private readonly catalogService: CatalogService) {}

  async getRecommendations(input: RecommendationInput): Promise<RecommendationResponse> {
    const requiredBudget = input.state?.budget ?? input.budget;
    if (!requiredBudget || requiredBudget <= 0) {
      return this.budgetRequiredResponse(input);
    }

    const catalogSnapshot = await this.catalogService.getCatalog();
    const catalog = catalogSnapshot.products.filter((product) => product.stock > 0);
    const step = input.step || "initial";

    if (step === "category") {
      return this.handleCategoryStep(input, catalog, catalogSnapshot.source);
    }

    if (step === "brand") {
      return this.handleBrandStep(input, catalog, catalogSnapshot.source);
    }

    if (step === "use") {
      return this.handleUseStep(input, catalog, catalogSnapshot.source);
    }

    if (step === "priority") {
      return this.handlePriorityStep(input, catalog, catalogSnapshot.source);
    }

    return this.handleInitialStep(input, catalog, catalogSnapshot.source);
  }

  private budgetRequiredResponse(input: RecommendationInput): RecommendationResponse {
    const baseRequest = input.state?.baseRequest || input.message || "";

    return {
      mode: "question",
      answer: baseRequest
        ? "Necesito tu presupuesto en CLP para continuar con la recomendacion. Sin ese dato no avanzare a marca, uso ni resultados."
        : "Para comenzar necesito dos cosas: el componente que buscas y tu presupuesto en CLP.",
      suggestions: [],
      nextStep: "initial",
      quickOptions: [],
      state: {
        baseRequest,
        category: input.state?.category,
        preferredBrand: input.state?.preferredBrand,
        anyBrand: input.state?.anyBrand,
        useCase: input.state?.useCase,
        priority: input.state?.priority
      }
    };
  }

  private handleInitialStep(input: RecommendationInput, catalog: Product[], source: string): RecommendationResponse {
    const baseRequest = input.message.trim();
    const cleanedRequest = cleanText(baseRequest);
    const tokens = tokenize(baseRequest);
    const state: RecommendationState = {
      baseRequest,
      budget: input.budget
    };

    if (this.isUnsupportedComponentRequest(cleanedRequest)) {
      return this.unsupportedComponentResponse(state, catalog);
    }

    if (!baseRequest || !this.hasMeaningfulSignal(cleanedRequest, tokens, catalog)) {
      return this.notFoundResponse();
    }

    const detectedCategory = this.detectCategory(cleanedRequest, tokens);

    if (!detectedCategory) {
      return {
        mode: "question",
        answer:
          "Antes de recomendarte, necesito saber que componente buscas. Puedes decirme si quieres una tarjeta grafica, procesador, memoria RAM, placa madre o gabinete.",
        suggestions: [],
        nextStep: "category",
        quickOptions: categoryChoices,
        state
      };
    }

    state.category = detectedCategory;
    const categoryProducts = this.filterByCategory(catalog, detectedCategory);
    this.applyDetectedSignals(baseRequest, state, categoryProducts);

    return this.nextResponseAfterSignals(state, categoryProducts, catalog, source);
  }

  private handleCategoryStep(input: RecommendationInput, catalog: Product[], source: string): RecommendationResponse {
    const state = this.restoreState(input);
    const cleanedMessage = cleanText(input.message);
    const detectedCategory = this.detectCategory(cleanedMessage, tokenize(input.message));

    if (!detectedCategory) {
      if (this.isUnsupportedComponentRequest(cleanedMessage)) {
        return this.unsupportedComponentResponse(state, catalog);
      }

      return {
        mode: "question",
        answer:
          "No logre reconocer el tipo de componente. Elige una de estas opciones para seguir con una recomendacion precisa.",
        suggestions: [],
        nextStep: "category",
        quickOptions: categoryChoices,
        state
      };
    }

    state.category = detectedCategory;
    state.baseRequest = `${state.baseRequest} ${input.message}`.trim();
    const categoryProducts = this.filterByCategory(catalog, detectedCategory);
    this.applyDetectedSignals(state.baseRequest, state, categoryProducts);

    return this.nextResponseAfterSignals(state, categoryProducts, catalog, source);
  }

  private handleBrandStep(input: RecommendationInput, catalog: Product[], source: string): RecommendationResponse {
    const state = this.restoreState(input);
    const category = state.category || this.detectCategory(cleanText(state.baseRequest), tokenize(state.baseRequest));

    if (!category) {
      return this.handleInitialStep(
        {
          ...input,
          message: state.baseRequest,
          step: "initial"
        },
        catalog,
        source
      );
    }

    state.category = category;
    const categoryProducts = this.filterByCategory(catalog, category);
    const answerText = cleanText(input.message);

    if (this.isNoPreference(answerText)) {
      state.anyBrand = true;
      state.preferredBrand = undefined;
      this.applyDetectedSignals(input.message, state, categoryProducts);
      return this.nextResponseAfterSignals(state, categoryProducts, catalog, source);
    }

    const detectedBrand = this.detectBrand(input.message, categoryProducts);
    if (!detectedBrand) {
      return {
        mode: "question",
        answer: `No reconoci esa marca dentro de ${category}. ${this.buildBrandQuestion(category, categoryProducts)}`,
        suggestions: [],
        nextStep: "brand",
        quickOptions: this.buildBrandOptions(categoryProducts),
        state
      };
    }

    state.anyBrand = false;
    state.preferredBrand = detectedBrand;
    this.applyDetectedSignals(input.message, state, categoryProducts);
    return this.nextResponseAfterSignals(state, categoryProducts, catalog, source);
  }

  private handleUseStep(input: RecommendationInput, catalog: Product[], source: string): RecommendationResponse {
    const state = this.restoreState(input);
    const detectedUse = this.detectUseCase(input.message, true);

    if (!detectedUse) {
      return {
        mode: "question",
        answer:
          "Necesito un uso para afinar la recomendacion. Puedes responder gaming, oficina, edicion, diseno grafico o general.",
        suggestions: [],
        nextStep: "use",
        quickOptions: useCaseChoices,
        state
      };
    }

    state.useCase = detectedUse;
    if (!state.category) {
      return this.notFoundResponse(undefined, undefined, state);
    }

    const categoryProducts = this.filterByCategory(catalog, state.category);
    this.applyDetectedSignals(input.message, state, categoryProducts);
    return this.nextResponseAfterSignals(state, categoryProducts, catalog, source);
  }

  private handlePriorityStep(input: RecommendationInput, catalog: Product[], source: string): RecommendationResponse {
    const state = this.restoreState(input);
    const detectedPriority = this.detectPriority(input.message);

    if (!detectedPriority) {
      return {
        mode: "question",
        answer: "Ahora elige el criterio final: calidad, precio o calidad/precio.",
        suggestions: [],
        nextStep: "priority",
        quickOptions: priorityChoices,
        state
      };
    }

    state.priority = detectedPriority;
    const readyResponse = this.finalizeIfReady(state, catalog, source);
    if (readyResponse) {
      return readyResponse;
    }

    return this.notFoundResponse(state.category, state.preferredBrand, state);
  }

  private restoreState(input: RecommendationInput): RecommendationState {
    return {
      baseRequest: input.state?.baseRequest || input.message || "",
      budget: input.state?.budget ?? input.budget,
      category: input.state?.category,
      preferredBrand: input.state?.preferredBrand,
      anyBrand: input.state?.anyBrand,
      useCase: input.state?.useCase,
      priority: input.state?.priority
    };
  }

  private applyDetectedSignals(message: string, state: RecommendationState, categoryProducts: Product[]) {
    if (!state.category) {
      return;
    }

    const cleanedMessage = cleanText(message);

    if (!state.preferredBrand && !state.anyBrand) {
      const detectedBrand = this.detectBrand(message, categoryProducts);
      if (detectedBrand) {
        state.preferredBrand = detectedBrand;
        state.anyBrand = false;
      } else if (this.isNoPreference(cleanedMessage)) {
        state.anyBrand = true;
      }
    }

    if (!state.useCase) {
      const detectedUse = this.detectUseCase(message);
      if (detectedUse) {
        state.useCase = detectedUse;
      }
    }

    if (!state.priority) {
      const detectedPriority = this.detectPriority(message);
      if (detectedPriority) {
        state.priority = detectedPriority;
      }
    }
  }

  private nextResponseAfterSignals(
    state: RecommendationState,
    categoryProducts: Product[],
    catalog: Product[],
    source: string
  ): RecommendationResponse {
    if (!state.category) {
      return this.notFoundResponse(undefined, undefined, state);
    }

    const readyResponse = this.finalizeIfReady(state, catalog, source);
    if (readyResponse) {
      return readyResponse;
    }

    if (!state.preferredBrand && !state.anyBrand) {
      return this.askBrandQuestion(state.category, categoryProducts, state);
    }

    if (!state.useCase) {
      return this.askUseQuestion(state);
    }

    if (!state.priority) {
      return this.askPriorityQuestion(state);
    }

    return this.notFoundResponse(state.category, state.preferredBrand, state);
  }

  private finalizeIfReady(state: RecommendationState, catalog: Product[], source: string) {
    if (!state.category || !state.useCase || !state.priority || (!state.preferredBrand && !state.anyBrand)) {
      return undefined;
    }

    const suggestions = this.buildRankedSuggestions(catalog, state);
    if (suggestions.length === 0) {
      return this.noBudgetMatchResponse(state, catalog);
    }

    return {
      mode: "result" as const,
      answer: this.buildResultAnswer(suggestions[0], suggestions[1], state, source),
      suggestions,
      nextStep: "done" as const,
      quickOptions: [],
      state
    };
  }

  private askPriorityQuestion(state: RecommendationState): RecommendationResponse {
    return {
      mode: "question",
      answer: "Perfecto. Ahora elige el criterio principal: calidad, precio o calidad/precio.",
      suggestions: [],
      nextStep: "priority",
      quickOptions: priorityChoices,
      state
    };
  }

  private askUseQuestion(state: RecommendationState): RecommendationResponse {
    const brandLine = state.anyBrand
      ? "Perfecto, trabajare con marcas generales."
      : `Perfecto, trabajare solo con ${state.preferredBrand}.`;

    return {
      mode: "question",
      answer: `${brandLine} Ahora dime para que uso quieres el componente.`,
      suggestions: [],
      nextStep: "use",
      quickOptions: useCaseChoices,
      state
    };
  }

  private askBrandQuestion(category: string, categoryProducts: Product[], state: RecommendationState): RecommendationResponse {
    const brandQuestion = this.buildBrandQuestion(category, categoryProducts, state.preferredBrand);
    const usePrefix = state.useCase ? `Ya deje registrado que lo quieres para ${state.useCase}. ` : "";

    return {
      mode: "question",
      answer: `${usePrefix}${brandQuestion}`,
      suggestions: [],
      nextStep: "brand",
      quickOptions: this.buildBrandOptions(categoryProducts, state.preferredBrand),
      state
    };
  }

  private buildRankedSuggestions(catalog: Product[], state: RecommendationState) {
    if (!state.category) {
      return [];
    }

    const filtered = this.getFilteredCatalog(catalog, state);

    if (filtered.length === 0) {
      return [];
    }

    const withinBudget =
      state.budget && state.budget > 0 ? filtered.filter((product) => product.precio <= state.budget!) : filtered;

    if (withinBudget.length === 0) {
      return [];
    }

    const cleanedRequest = cleanText(state.baseRequest);
    const requestTokens = tokenize(state.baseRequest);

    return withinBudget
      .map((product) => ({
        product,
        score: this.scoreProduct(product, state, cleanedRequest, requestTokens)
      }))
      .sort((a, b) => b.score - a.score)
      .slice(0, 5)
      .map((entry, index, arr) => {
        const ranked = {
          ...entry.product,
          specs: buildTechnicalSpecs(entry.product),
          rankLabel: this.rankLabel(index),
          recommendationNote: this.buildRecommendationNote(
            entry.product,
            index,
            state,
            arr[0]?.product
          )
        };
        return ranked;
      });
  }

  private scoreProduct(
    product: Product,
    state: RecommendationState,
    cleanedRequest: string,
    requestTokens: string[]
  ) {
    const haystack = cleanText(`${product.nombre} ${product.descripcion} ${product.categoria} ${product.marca || ""}`);
    const performance = this.performanceScore(product);
    const useCase = this.normalizeUseCase(state.useCase || "general");
    const priority = state.priority || "calidad/precio";
    const normalizedPriority = this.normalizePriority(priority);
    const basePerformanceWeight =
      normalizedPriority === "calidad" ? 4.05 : normalizedPriority === "precio" ? 1.1 : 2.5;
    const useCaseWeight =
      normalizedPriority === "calidad" ? 1.15 : normalizedPriority === "precio" ? 0.7 : 0.95;

    let score = performance * basePerformanceWeight;

    if (cleanedRequest && haystack.includes(cleanedRequest)) {
      score += 24;
    }

    for (const token of requestTokens) {
      if (haystack.includes(token)) {
        score += 7;
      } else if (haystack.split(" ").some((word) => tokenMatch(token, word))) {
        score += 4;
      }
    }

    score += this.useCaseBonus(product, useCase, performance) * useCaseWeight;
    score += this.priorityBonus(product, performance, priority);

    if (state.budget) {
      if (product.precio <= state.budget) {
        const remainingBudget = state.budget - product.precio;
        if (normalizedPriority === "precio") {
          score += Math.max(14, 34 - Math.round(remainingBudget / 35000));
        } else if (normalizedPriority === "calidad/precio") {
          score += Math.max(12, 26 - Math.round(remainingBudget / 60000));
        } else {
          score += 14;
        }

        if (useCase === "oficina" || useCase === "general") {
          score += Math.max(0, 12 - Math.round(remainingBudget / 65000));
        }
      }
    }

    score += Math.min(12, product.stock);
    return score;
  }

  private priorityBonus(product: Product, performance: number, priority: string) {
    const normalizedPriority = this.normalizePriority(priority);
    const valueIndex = (performance * 1000) / Math.max(product.precio, 1);

    if (normalizedPriority === "calidad") {
      return performance * 4.2;
    }

    if (normalizedPriority === "precio") {
      return 520 - product.precio / 1200 + valueIndex * 10 + performance * 0.08;
    }

    return performance * 1.1 - product.precio / 5000 + valueIndex * 140;
  }

  private normalizePriority(priority: string) {
    const cleanedPriority = cleanText(priority);
    if (cleanedPriority.includes("calidad") && cleanedPriority.includes("precio")) return "calidad/precio";
    if (cleanedPriority.includes("precio")) return "precio";
    return "calidad";
  }

  private normalizeUseCase(useCase: string) {
    const cleanedUseCase = cleanText(useCase);
    if (cleanedUseCase.includes("gaming") || cleanedUseCase.includes("jugar") || cleanedUseCase.includes("gamer")) {
      return "gaming";
    }

    if (cleanedUseCase.includes("oficina") || cleanedUseCase.includes("trabajo")) {
      return "oficina";
    }

    if (cleanedUseCase.includes("edicion") || cleanedUseCase.includes("render") || cleanedUseCase.includes("video")) {
      return "edicion";
    }

    if (cleanedUseCase.includes("diseno") || cleanedUseCase.includes("grafico") || cleanedUseCase.includes("creativo")) {
      return "diseno grafico";
    }

    return "general";
  }

  private useCaseBonus(product: Product, useCase: string, performance: number) {
    const category = productCategory(product);
    if (useCase === "gaming") {
      if (category.includes("tarjetas") || category.includes("procesadores")) {
        return performance * 2.5;
      }
      if (category.includes("memorias")) {
        return this.extractMemorySpeed(product) * 0.06 + this.extractMemoryCapacity(product) * 1.5;
      }
      return performance * 1.25;
    }

    if (useCase === "edicion" || useCase === "diseno grafico") {
      if (category.includes("tarjetas") || category.includes("procesadores")) {
        return performance * 2.15;
      }
      if (category.includes("memorias")) {
        return this.extractMemorySpeed(product) * 0.035 + this.extractMemoryCapacity(product) * 2.4;
      }
      if (category.includes("placas")) {
        return performance * 1.4;
      }
      return performance * 1.1;
    }

    if (useCase === "oficina") {
      return 150 - product.precio / 4800 + performance * 0.45;
    }

    return performance * 1.3 - product.precio / 20000;
  }

  private performanceScore(product: Product) {
    const text = cleanText(`${product.nombre} ${product.descripcion}`);
    const category = productCategory(product);

    if (category.includes("tarjetas")) {
      return this.findMappedPerformance(text, gpuPerformance, 70);
    }

    if (category.includes("procesadores")) {
      return this.findMappedPerformance(text, cpuPerformance, 60);
    }

    if (category.includes("placas")) {
      return this.findMappedPerformance(text, motherboardPerformance, 58);
    }

    if (category.includes("gabinetes")) {
      return this.findMappedPerformance(text, cabinetPerformance, 55);
    }

    if (category.includes("memorias")) {
      return this.extractMemorySpeed(product) / 60 + this.extractMemoryCapacity(product) * 2;
    }

    return 50;
  }

  private findMappedPerformance(text: string, mapping: Record<string, number>, fallback: number) {
    for (const [key, score] of Object.entries(mapping)) {
      if (text.includes(key)) {
        return score;
      }
    }
    return fallback;
  }

  private extractMemorySpeed(product: Product) {
    const match = `${product.nombre} ${product.descripcion}`.match(/(\d{4})/);
    return Number(match?.[1] || 3200);
  }

  private extractMemoryCapacity(product: Product) {
    const match = `${product.nombre} ${product.descripcion}`.match(/(\d+)\s*GB/i);
    return Number(match?.[1] || 16);
  }

  private rankLabel(index: number) {
    const prefix = ordinalLabels[index] || `${index + 1}o`;
    return index === 0 ? "Mejor recomendacion" : `${prefix.charAt(0).toUpperCase()}${prefix.slice(1)} recomendacion`;
  }

  private positionLabel(index: number) {
    const positions = ["primera", "segunda", "tercera", "cuarta", "quinta"];
    return positions[index] || `${index + 1}a`;
  }

  private rankingScope(state: RecommendationState) {
    return state.anyBrand ? "entre las marcas disponibles" : `dentro de ${state.preferredBrand}`;
  }

  private useCaseReason(state: RecommendationState, product: Product) {
    const useCase = state.useCase || "general";
    const category = productCategory(product);

    if (useCase === "gaming") {
      if (category.includes("tarjetas")) return "prioriza potencia grafica para juegos y resoluciones altas";
      if (category.includes("procesadores")) return "prioriza rendimiento fuerte en gaming y buen margen para tareas exigentes";
      if (category.includes("memorias")) return "aporta una velocidad conveniente para equipos orientados a gaming";
      return "encaja bien en un armado orientado a gaming";
    }

    if (useCase === "edicion") {
      return "favorece un rendimiento estable para edicion y cargas de trabajo pesadas";
    }

    if (useCase === "diseno grafico") {
      return "favorece fluidez para diseno grafico y trabajo creativo";
    }

    if (useCase === "oficina") {
      return "mantiene un equilibrio util para trabajo diario, fluidez y costo";
    }

    return "mantiene un equilibrio general entre rendimiento, precio y disponibilidad";
  }

  private priorityReason(state: RecommendationState) {
    const normalizedPriority = this.normalizePriority(state.priority || "calidad/precio");

    if (normalizedPriority === "calidad") {
      return "Tambien priorice calidad, por eso subi primero los componentes con mayor potencia tecnica que si entran en tu presupuesto.";
    }

    if (normalizedPriority === "precio") {
      return "Tambien priorice precio, por eso subi primero las opciones menos costosas.";
    }

    return "Tambien priorice calidad/precio, por eso destaque componentes potentes con un precio mas accesible.";
  }

  private budgetReason(
    product: Product,
    state: RecommendationState
  ) {
    if (!state.budget) {
      return "Se considero tu consulta sin una regla adicional de presupuesto.";
    }

    if (product.precio <= state.budget) {
      return `Ademas entra en tu presupuesto de $${state.budget}.`;
    }

    return `Queda sobre tu presupuesto de $${state.budget}.`;
  }

  private stockReason(product: Product) {
    if (product.stock >= 15) {
      return "Tambien tiene stock comodo para compra inmediata.";
    }

    if (product.stock >= 8) {
      return "Ademas mantiene un stock sano en catalogo.";
    }

    return "Eso si, tiene menos stock que otras opciones y conviene revisarlo pronto.";
  }

  private comparisonReason(product: Product, index: number, topProduct: Product | undefined) {
    if (!topProduct || index === 0) {
      return "";
    }

    const topPerformance = this.performanceScore(topProduct);
    const currentPerformance = this.performanceScore(product);
    const performanceGap = topPerformance - currentPerformance;

    if (product.precio < topProduct.precio && performanceGap <= 6) {
      return "Quedo en esa posicion porque baja un poco la potencia frente a la primera, pero mejora el costo.";
    }

    if (product.precio < topProduct.precio) {
      return "Quedo en esa posicion porque ofrece una alternativa mas accesible, aunque con menos potencia que la principal.";
    }

    if (performanceGap <= 4) {
      return "Quedo en esa posicion porque se acerca bastante a la recomendacion principal en rendimiento, pero no la supera en balance general.";
    }

    if (performanceGap <= 10) {
      return "Quedo en esa posicion porque mantiene un nivel competitivo, aunque la opcion principal sigue siendo mas fuerte para lo que pediste.";
    }

    return "Quedo en esa posicion porque funciona bien para tu necesidad, pero las opciones anteriores tienen mejor balance global.";
  }

  private buildRecommendationNote(
    product: Product,
    index: number,
    state: RecommendationState,
    topProduct?: Product
  ) {
    const position = this.positionLabel(index);
    const scope = this.rankingScope(state);
    const useReason = this.useCaseReason(state, product);
    const priorityReason = this.priorityReason(state);
    const budgetReason = this.budgetReason(product, state);
    const stockReason = this.stockReason(product);

    if (index === 0) {
      return `La puse como ${position} opcion porque es la que mejor balance logra ${scope}: ${useReason}. ${priorityReason} ${budgetReason} ${stockReason}`;
    }

    const comparisonReason = this.comparisonReason(product, index, topProduct);
    return `La puse como ${position} opcion porque ${useReason}. ${priorityReason} ${comparisonReason} ${budgetReason} ${stockReason}`;
  }

  private buildResultAnswer(main: Product, second: Product | undefined, state: RecommendationState, source: string) {
    const lines = [
      "Recomendacion para GM-COMPONENTS",
      "",
      `Este es el mejor componente que te puedo recomendar: ${main.nombre}.`,
      `Marca: ${main.marca || "No especificada"}.`,
      `Categoria: ${main.categoria}.`,
      `Criterio de decision: ${state.priority || "Calidad/Precio"}.`,
      `Precio: $${main.precio}.`,
      `Stock disponible: ${main.stock}.`,
      main.recommendationNote || "Coincide mejor con la necesidad indicada.",
      "",
      "Caracteristicas tecnicas destacadas"
    ];

    for (const spec of main.specs || []) {
      lines.push(`- ${spec}`);
    }

    if (second) {
      lines.push("", `Tambien te dejare una segunda alternativa: ${second.nombre}.`);
      if (second.recommendationNote) {
        lines.push(second.recommendationNote);
      }
    }

    lines.push(
      "",
      source === "local-fallback"
        ? "Datos usados: respaldo local de la base de productos GM-COMPONENTS."
        : "Datos usados: base de productos en la nube de GM-COMPONENTS."
    );

    return lines.join("\n");
  }

  private buildBrandOptions(products: Product[], preferredBrand?: string) {
    const brands = this.referenceBrandsForCategory(products[0]?.categoria || "");

    const ordered = preferredBrand
      ? [preferredBrand, ...brands.filter((brand) => cleanText(brand) !== cleanText(preferredBrand))]
      : brands;

    return [...ordered, "Sin preferencia"];
  }

  private buildBrandQuestion(category: string, products: Product[], preferredBrand?: string) {
    const brands = this.referenceBrandsForCategory(category);
    const brandList = brands.length > 0 ? brands.join(", ") : "sin marcas registradas";
    const categoryLabel = this.formatCategoryLabel(category);
    const intro = preferredBrand
      ? `Para ${categoryLabel} tengo estas marcas en el catalogo copiado de GM-COMPONENTS: ${brandList}. Dime si quieres ${preferredBrand} o si prefieres opciones generales.`
      : `Perfecto. Para ${categoryLabel} tengo estas marcas en el catalogo copiado de GM-COMPONENTS: ${brandList}. Dime si tienes alguna preferencia o si quieres opciones generales.`;

    return intro;
  }

  private referenceBrandsForCategory(category: string) {
    const categoryKey = cleanText(category);
    const referenceProducts = localCatalog.filter((product) => copiedCatalogCategory(product) === categoryKey);
    return this.listBrands(referenceProducts);
  }

  private listBrands(products: Product[]) {
    const uniqueBrands = new Map<string, string>();

    for (const brand of products.map((product) => product.marca).filter(Boolean) as string[]) {
      const key = cleanText(brand);
      if (!uniqueBrands.has(key)) {
        uniqueBrands.set(key, brand);
      }
    }

    return [...uniqueBrands.values()].sort((a, b) => a.localeCompare(b));
  }

  private formatCategoryLabel(category: string) {
    const categoryKey = cleanText(category);
    if (categoryKey === cleanText("Tarjetas Graficas")) return "tarjetas graficas";
    if (categoryKey === cleanText("Memorias RAM")) return "memorias RAM";
    if (categoryKey === cleanText("Placas Madre")) return "placas madre";
    if (categoryKey === cleanText("Gabinetes")) return "gabinetes";
    if (categoryKey === cleanText("Procesadores")) return "procesadores";
    return category.toLowerCase();
  }

  private detectCategory(cleanedSearch: string, tokens: string[]) {
    const aliasMatches = Object.entries(categoryAliases)
      .map(([category, aliases]) => {
        const score = aliases.reduce((total, alias) => {
          const aliasText = cleanText(alias);

          if (cleanedSearch.includes(aliasText)) {
            return total + 10;
          }

          const aliasTokens = tokenize(aliasText);
          if (aliasTokens.length > 1 && aliasTokens.every((aliasToken) => tokens.some((token) => tokenMatch(token, aliasToken)))) {
            return total + 7;
          }

          if (aliasTokens.length === 1 && tokens.some((token) => tokenMatch(token, aliasText))) {
            return total + 6;
          }

          return total;
        }, 0);

        return { category, score };
      })
      .sort((a, b) => b.score - a.score);

    if (aliasMatches[0] && aliasMatches[0].score > 0) {
      return aliasMatches[0].category;
    }

    const scored = Object.entries(categoryKeywords)
      .map(([category, keywords]) => {
        const score = keywords.reduce((total, keyword) => {
          const keywordText = cleanText(keyword);
          if (cleanedSearch.includes(keywordText)) return total + 3;
          if (tokens.some((token) => tokenMatch(token, keywordText))) return total + 2;
          return total;
        }, 0);
        return { category, score };
      })
      .sort((a, b) => b.score - a.score);

    return scored[0] && scored[0].score > 0 ? scored[0].category : "";
  }

  private detectBrand(searchText: string, products: Product[]) {
    const normalizedSearch = cleanText(searchText);
    const tokens = tokenize(searchText);
    const brands = this.listBrands(products);

    const scored = brands
      .map((brand) => {
        const brandKey = cleanText(brand);
        let score = 0;

        if (normalizedSearch.includes(brandKey)) {
          score += 6;
        }

        if (tokens.some((token) => tokenMatch(token, brandKey))) {
          score += 4;
        }

        for (const token of tokens) {
          for (const brandToken of tokenize(brandKey)) {
            if (tokenMatch(token, brandToken)) {
              score += 2;
            }
          }
        }

        return { brand, score };
      })
      .sort((a, b) => b.score - a.score);

    return scored[0] && scored[0].score >= 4 ? scored[0].brand : "";
  }

  private detectUseCase(answer: string, allowImplicitGeneral = false) {
    const cleaned = cleanText(answer);
    const tokens = tokenize(answer);

    if (allowImplicitGeneral && this.isNoPreference(cleaned)) {
      return "general";
    }

    const scored = Object.entries(useCaseKeywords)
      .map(([useCase, keywords]) => {
        const score = keywords.reduce((total, keyword) => {
          const keywordText = cleanText(keyword);
          if (cleaned.includes(keywordText)) return total + 4;
          if (tokens.some((token) => tokenMatch(token, keywordText))) return total + 2;
          return total;
        }, 0);
        return { useCase, score };
      })
      .sort((a, b) => b.score - a.score);

    return scored[0] && scored[0].score > 0 ? scored[0].useCase : "";
  }

  private detectPriority(answer: string) {
    const cleaned = cleanText(answer);
    const tokens = tokenize(answer);

    const scored = Object.entries(priorityKeywords)
      .map(([priority, keywords]) => {
        const score = keywords.reduce((total, keyword) => {
          const keywordText = cleanText(keyword);
          if (cleaned.includes(keywordText)) return total + 5;
          if (tokens.some((token) => tokenMatch(token, keywordText))) return total + 2;
          return total;
        }, 0);
        return { priority, score };
      })
      .sort((a, b) => b.score - a.score);

    return scored[0] && scored[0].score > 0 ? scored[0].priority : "";
  }

  private isNoPreference(answer: string) {
    return noPreferenceKeywords.some((keyword) => answer.includes(cleanText(keyword)));
  }

  private hasMeaningfulSignal(cleanedSearch: string, tokens: string[], products: Product[]) {
    if (cleanedSearch.length < 3 || tokens.length === 0) {
      return false;
    }

    return products.some((product) => {
      const haystack = cleanText(`${product.nombre} ${product.descripcion} ${product.categoria} ${product.marca || ""}`);
      if (haystack.includes(cleanedSearch)) {
        return true;
      }

      return tokens.some((token) => {
        if (token.length < 3) return false;
        if (haystack.includes(token)) return true;
        return haystack.split(" ").some((word) => tokenMatch(token, word));
      });
    });
  }

  private filterByCategory(products: Product[], category: string) {
    const categoryKey = cleanText(category);
    return products.filter((product) => productCategory(product) === categoryKey);
  }

  private isUnsupportedComponentRequest(cleanedSearch: string) {
    return unsupportedComponentKeywords.some((keyword) => cleanedSearch.includes(cleanText(keyword)));
  }

  private unsupportedComponentResponse(state: RecommendationState, catalog: Product[]): RecommendationResponse {
    return {
      mode: "question",
      answer: `Lo lamento, pero no cuento con ese componente en la base de datos. Estos son los componentes con los que cuento: ${this.availableCategoryList(catalog)}.`,
      suggestions: [],
      nextStep: "category",
      quickOptions: this.availableCategoryOptions(catalog),
      state
    };
  }

  private availableCategoryOptions(catalog: Product[]) {
    const uniqueCategories = new Map<string, string>();

    for (const product of catalog) {
      const key = cleanText(product.categoria);
      if (!uniqueCategories.has(key)) {
        uniqueCategories.set(key, product.categoria);
      }
    }

    return [...uniqueCategories.values()];
  }

  private availableCategoryList(catalog: Product[]) {
    const categories = this.availableCategoryOptions(catalog).map((category) => this.formatCategoryLabel(category));
    if (categories.length === 0) {
      return "tarjetas graficas, procesadores, memorias RAM, placas madre y gabinetes";
    }

    if (categories.length === 1) {
      return categories[0];
    }

    if (categories.length === 2) {
      return `${categories[0]} y ${categories[1]}`;
    }

    return `${categories.slice(0, -1).join(", ")} y ${categories[categories.length - 1]}`;
  }

  private getFilteredCatalog(catalog: Product[], state: RecommendationState) {
    let filtered = this.filterByCategory(catalog, state.category || "");
    if (!state.anyBrand && state.preferredBrand) {
      filtered = filtered.filter((product) => productBrand(product) === cleanText(state.preferredBrand || ""));
    }

    return filtered;
  }

  private noBudgetMatchResponse(state: RecommendationState, catalog: Product[]): RecommendationResponse {
    const filtered = this.getFilteredCatalog(catalog, state);

    if (filtered.length === 0) {
      return this.notFoundResponse(state.category, state.preferredBrand, state);
    }

    if (!state.budget) {
      return this.notFoundResponse(state.category, state.preferredBrand, state);
    }

    const cheapest = [...filtered].sort((a, b) => a.precio - b.precio)[0];
    const categoryLabel = this.formatCategoryLabel(state.category || "componentes");
    const brandLabel = state.anyBrand || !state.preferredBrand ? "" : ` de ${state.preferredBrand}`;

    return {
      mode: "result",
      answer:
        `Recomendacion para GM-COMPONENTS\n\nNo encontre ${categoryLabel}${brandLabel} dentro de tu presupuesto de $${state.budget}.\n` +
        `La opcion mas accesible que si cumple con ese filtro parte desde $${cheapest.precio}.\n` +
        "Si quieres, intenta subir un poco el presupuesto o cambiar la marca para buscar alternativas.",
      suggestions: [],
      nextStep: "done",
      quickOptions: [],
      state
    };
  }

  private notFoundResponse(category?: string, brand?: string, state?: RecommendationState): RecommendationResponse {
    if (category && brand) {
      return {
        mode: "result",
        answer: `Recomendacion para GM-COMPONENTS\n\nNo encontre productos de ${brand} en ${category} dentro de la base de datos actual.`,
        suggestions: [],
        nextStep: "done",
        quickOptions: [],
        state: state || { baseRequest: "" }
      };
    }

    return {
      mode: "result",
      answer:
        "Recomendacion para GM-COMPONENTS\n\nEso no esta en mi base de datos.\nPrueba consultando por categoria, marca o modelo de componente.",
      suggestions: [],
      nextStep: "done",
      quickOptions: [],
      state: state || { baseRequest: "" }
    };
  }
}

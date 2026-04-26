import { Product } from "../types/product.js";

const normalize = (value: string) => value.toLowerCase();

const cpuReference: Record<string, { cores: string; socket: string }> = {
  "i9-13900k": { cores: "24 nucleos / 32 hilos", socket: "LGA1700" },
  "i7-13700k": { cores: "16 nucleos / 24 hilos", socket: "LGA1700" },
  "i5-13600k": { cores: "14 nucleos / 20 hilos", socket: "LGA1700" },
  "ryzen 9 7950x": { cores: "16 nucleos / 32 hilos", socket: "AM5" },
  "ryzen 7 7700x": { cores: "8 nucleos / 16 hilos", socket: "AM5" },
  "ryzen 5 7600x": { cores: "6 nucleos / 12 hilos", socket: "AM5" }
};

const extractMatch = (text: string, pattern: RegExp) => {
  const match = text.match(pattern);
  return match?.[1] || "";
};

export const buildTechnicalSpecs = (product: Product) => {
  const category = normalize(product.categoria);
  const baseText = `${product.nombre} ${product.descripcion}`;
  const text = normalize(baseText);
  const specs: string[] = [];

  if (category.includes("tarjetas")) {
    const model = extractMatch(baseText, /(RTX\s*\d{4}|RX\s*\d{4,5})/i);
    const vram = extractMatch(baseText, /(\d+\s*GB)/i);
    if (model) specs.push(`GPU: ${model.toUpperCase()}`);
    if (vram) specs.push(`Memoria de video: ${vram.toUpperCase()}`);
    if (text.includes("rtx")) specs.push("Soporte Ray Tracing: si");
    if (text.includes("4k") || text.includes("7900") || text.includes("7800") || text.includes("4070")) {
      specs.push("Resolucion objetivo: 1440p a 4K");
    } else {
      specs.push("Resolucion objetivo: 1080p a 1440p");
    }
    if (text.includes("oc")) specs.push("Incluye overclock de fabrica (OC)");
  }

  if (category.includes("memorias")) {
    const ramSize = extractMatch(baseText, /(\d+\s*GB)/i);
    const kit = extractMatch(baseText, /(\d+\s*x\s*\d+\s*GB)/i);
    const ddr = extractMatch(baseText, /(DDR\d)/i);
    if (ramSize) specs.push(`Capacidad total: ${ramSize.toUpperCase()}`);
    if (kit) specs.push(`Formato kit: ${kit.toUpperCase()}`);
    if (ddr) specs.push(`Tipo de memoria: ${ddr.toUpperCase()}`);
    const speed = extractMatch(baseText, /(\d{4})/);
    if (speed) specs.push(`Frecuencia referencial: ${speed} MHz`);
  }

  if (category.includes("procesador")) {
    const foundReference = Object.entries(cpuReference).find(([key]) => text.includes(key));
    const model = extractMatch(baseText, /(Core\s*i\d-\d{4,5}K?|Ryzen\s*\d\s*\d{4,5}X?)/i);
    if (model) specs.push(`Modelo CPU: ${model}`);
    if (foundReference) {
      specs.push(`Nucleos e hilos: ${foundReference[1].cores}`);
      specs.push(`Socket: ${foundReference[1].socket}`);
    }
    specs.push("Uso recomendado: gaming y productividad");
  }

  if (category.includes("placas")) {
    const chipset = extractMatch(baseText, /((Z|X|B)\d{3,4})/i);
    if (chipset) specs.push(`Chipset: ${chipset.toUpperCase()}`);
    if (text.includes("x570") || text.includes("b550")) specs.push("Plataforma: AMD");
    if (text.includes("z590") || text.includes("z690") || text.includes("z790")) specs.push("Plataforma: Intel");
    specs.push("Compatibilidad: expansion para PC de escritorio");
  }

  if (category.includes("gabinetes")) {
    specs.push("Tipo: gabinete para PC de escritorio");
    specs.push("Enfoque: flujo de aire y organizacion interna");
    specs.push("Compatibilidad: armado gamer o profesional");
  }

  if (specs.length === 0) {
    specs.push("Caracteristicas tecnicas no disponibles para este modelo en la base actual.");
  }

  return specs.slice(0, 5);
};

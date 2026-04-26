export interface ExternalReferenceFact {
  id: string;
  sourceName: string;
  sourceUrl: string;
  title: string;
  summary: string;
  content: string;
  tags: string[];
}

export const externalReferenceFacts: ExternalReferenceFact[] = [
  {
    id: "intel-lga1700-compatibility",
    sourceName: "Intel Support",
    sourceUrl: "https://www.intel.com/content/www/us/en/support/articles/000092149/processors.html",
    title: "Compatibility of Intel Core Desktop Processors (12th, 13th and 14th gen)",
    summary: "Referencia publica para compatibilidad entre procesadores Intel recientes y placas madre con chipsets 600 y 700.",
    content:
      "Los procesadores Intel Core desktop de 12a, 13a y 14a generacion usan socket LGA1700. Intel indica compatibilidad con placas madre basadas en chipsets serie 600 y serie 700, y soporte para DDR4 y DDR5 segun plataforma. Esta referencia externa sirve para reforzar respuestas de compatibilidad basica y contexto tecnico general.",
    tags: ["intel", "lga1700", "compatibilidad", "placas madre", "procesadores", "ddr4", "ddr5"]
  },
  {
    id: "amd-ryzen-7000-am5",
    sourceName: "AMD Newsroom",
    sourceUrl:
      "https://www.amd.com/en/newsroom/press-releases/2022-8-29-amd-launches-ryzen-7000-series-desktop-processors-.html",
    title: "AMD Launches Ryzen 7000 Series Desktop Processors with Zen 4 Architecture",
    summary: "Referencia publica sobre la plataforma AM5 y el foco de Ryzen 7000 en gaming y creacion de contenido.",
    content:
      "AMD presenta la serie Ryzen 7000 para escritorio como una plataforma AM5 orientada a gaming, entusiastas y creadores de contenido. La referencia externa se usa para dar contexto adicional sobre uso esperado, compatibilidad de plataforma y posicionamiento de rendimiento en CPUs AMD modernas.",
    tags: ["amd", "ryzen 7000", "am5", "gaming", "creacion de contenido", "procesadores"]
  },
  {
    id: "nvidia-rtx-4060-family",
    sourceName: "NVIDIA",
    sourceUrl: "https://www.nvidia.com/en-us/geforce/graphics-cards/40-series/rtx-4060-4060ti/",
    title: "GeForce RTX 4060 Family",
    summary: "Referencia publica sobre la familia RTX 4060 y su enfoque en gaming con Ada Lovelace, ray tracing y DLSS 3.",
    content:
      "NVIDIA posiciona la familia GeForce RTX 4060 como una linea de tarjetas graficas para gaming y creacion, basada en Ada Lovelace, con tecnologias como ray tracing y DLSS 3. Esta fuente externa sirve para enriquecer explicaciones de uso gaming y valor tecnico de GPUs modernas en el catalogo.",
    tags: ["nvidia", "rtx 4060", "gaming", "dlss 3", "ray tracing", "tarjetas graficas"]
  },
  {
    id: "amd-rx-7900-xt",
    sourceName: "AMD",
    sourceUrl: "https://www.amd.com/en/products/graphics/desktops/radeon/7000-series/amd-radeon-rx-7900xt.html",
    title: "AMD Radeon RX 7900 XT",
    summary: "Referencia publica para rendimiento 4K y requisitos generales de una GPU AMD de gama alta.",
    content:
      "AMD describe la Radeon RX 7900 XT como una grafica orientada a rendimiento de nueva generacion en 4K y mas alla, con requerimientos de alimentacion y memoria propios de una GPU de gama alta. La fuente externa se usa como contexto complementario para recomendaciones de tarjetas graficas potentes y explicaciones tecnicas de nivel general.",
    tags: ["amd", "rx 7900 xt", "4k", "gpu", "tarjetas graficas", "alto rendimiento"]
  }
];

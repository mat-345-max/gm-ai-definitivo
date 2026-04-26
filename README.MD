# GM-COMPONENTS IA

Proyecto de GM-COMPONENTS que integra dos funciones de inteligencia artificial en una sola app:

- `FAQ IA`: responde preguntas frecuentes sobre la tienda, categorías, productos y stock.
- `Recomendaciones IA`: guía al usuario para recomendar componentes reales del catálogo según presupuesto, marca, uso y prioridad.

La interfaz está construida con `Angular + Ionic`.  
El flujo de `FAQ` corre a través de `groq-proxy` (`Node + Express + CommonJS`) y el flujo de `Recomendaciones` usa un backend local en `backend` (`TypeScript + Express`) conectado al frontend actual sin reemplazar su funcionamiento.

## Qué hace el proyecto

### FAQ IA
- Usa una base FAQ interna.
- Consulta el catálogo real de productos.
- Usa embeddings con Voyage AI.
- Recupera contexto con RAG.
- Genera la respuesta final con Groq.

### Recomendaciones IA
- Exige presupuesto para poder recomendar.
- Pregunta o detecta categoría, marca, uso y prioridad.
- Trabaja solo con productos reales del catálogo.
- Respeta el presupuesto ingresado por el usuario.
- Usa reglas de negocio para rankear productos.
- Usa una capa RAG adicional para mejorar la explicación final.
- Muestra imágenes y datos del producto recomendado.

## Estructura del proyecto

```text
C:\gmcomponents-ia-EVA-1
├── src/                 Frontend Angular + Ionic
├── groq-proxy/          Backend FAQ y puente de integración
├── backend/             Backend local de recomendaciones
├── package.json         Script principal para levantar todo
└── README.md
```

## Requisitos

Antes de ejecutar el proyecto necesitas:

- `Node.js` 18 o superior
- `npm`
- una clave válida de `Groq`
- una clave válida de `Voyage AI`
- `MongoDB Atlas` solo si quieres guardar logs en base de datos

## Archivos `.env` que debes crear

Este proyecto necesita dos archivos `.env`: uno para `groq-proxy` y otro para `backend`.

### 1. `.env` de FAQ

Crea este archivo:

```text
C:\gmcomponents-ia-EVA-1\groq-proxy\.env
```

Puedes partir copiando:

```text
C:\gmcomponents-ia-EVA-1\groq-proxy\.env.example
```

Variables importantes:

```env
PORT=8787

GROQ_API_KEY=YOUR_GROQ_API_KEY
CATALOG_API_URL=https://gmcomponents.onrender.com/backend/products/
RECOMMENDATION_API_URL=http://localhost:4000/api/recommendations/chat

VOYAGE_API_KEY=YOUR_VOYAGE_API_KEY
VOYAGE_MODEL=voyage-4-large
VOYAGE_EMBEDDINGS_URL=https://api.voyageai.com/v1/embeddings

MONGODB_URI=YOUR_MONGODB_URI
MONGODB_DB=faq_logs
MONGODB_COLLECTION=gm_componentes_logs_faq
MONGODB_TTL_SECONDS=60
```

### 2. `.env` de Recomendaciones

Crea este archivo:

```text
C:\gmcomponents-ia-EVA-1\backend\.env
```

Puedes partir copiando:

```text
C:\gmcomponents-ia-EVA-1\backend\.env.example
```

Variables importantes:

```env
PORT=4000

GROQ_API_KEY=YOUR_GROQ_API_KEY
GROQ_MODEL=llama-3.3-70b-versatile
GROQ_CHAT_URL=https://api.groq.com/openai/v1/chat/completions
GROQ_MAX_TOKENS=700
GROQ_TIMEOUT_MS=18000

RAG_ENABLED=true
VOYAGE_API_KEY=YOUR_VOYAGE_API_KEY
VOYAGE_EMBED_MODEL=voyage-3-lite
VOYAGE_EMBED_URL=https://api.voyageai.com/v1/embeddings

RAG_CHUNK_SIZE=520
RAG_CHUNK_OVERLAP=80
RAG_TOP_K=5
RAG_EMBED_BATCH_SIZE=32
RAG_QUERY_TIMEOUT_MS=12000
RAG_INDEX_DIR=RAG/data
RAG_INDEX_FILENAME=recommendations.index.json

MONGODB_URI=YOUR_MONGODB_URI
MONGODB_DB_NAME=recomendacion_ia_logs
MONGODB_LOGS_COLLECTION=recomendacion_ia_logs
```

## Instalación paso a paso

Haz esto solo la primera vez.

### 1. Instalar dependencias del proyecto principal

```powershell
cd C:\gmcomponents-ia-EVA-1
npm.cmd install
```

### 2. Instalar dependencias del backend FAQ

```powershell
cd C:\gmcomponents-ia-EVA-1\groq-proxy
npm.cmd install
```

### 3. Instalar dependencias del backend de recomendaciones

```powershell
cd C:\gmcomponents-ia-EVA-1\backend
npm.cmd install
```

### 4. Crear los archivos `.env`

Copia los `.env.example` a `.env` en:

- `C:\gmcomponents-ia-EVA-1\groq-proxy`
- `C:\gmcomponents-ia-EVA-1\backend`

Y completa las claves reales.

## Cómo ejecutar el proyecto

Una vez instaladas las dependencias y creados los `.env`, vuelve a la raíz:

```powershell
cd C:\gmcomponents-ia-EVA-1
```

Y ejecuta:

```powershell
npm.cmd start
```

## Qué hace `npm.cmd start`

Levanta automáticamente estos tres servicios:

- frontend Angular/Ionic en `http://localhost:4200`
- backend FAQ (`groq-proxy`) en `http://localhost:8787`
- backend de recomendaciones en `http://localhost:4000`

La vista principal de uso es:

- [http://localhost:4200/ia-hub](http://localhost:4200/ia-hub)

## Cómo probar la app

### Pruebas para FAQ IA

Puedes probar con consultas como:

- `que es gm components`
- `que venden`
- `graficas nvidia`
- `tienen stock de rtx 4060`
- `que procesadores amd tienen`

Qué deberías ver:

- una respuesta textual
- sugerencias si corresponde
- producto destacado o productos relacionados
- imágenes cuando el resultado incluya productos

### Pruebas para Recomendaciones IA

La recomendación funciona con este flujo:

1. el usuario indica el componente y el presupuesto
2. la IA pregunta o detecta la marca
3. la IA pregunta o detecta el uso
4. la IA pregunta o detecta la prioridad
5. la IA devuelve productos que sí cumplen con el presupuesto

Casos sugeridos:

#### Caso 1
- mensaje inicial: `quiero una grafica`
- presupuesto: `600000`
- marca: `AMD`
- uso: `gaming`
- prioridad: `calidad/precio`

#### Caso 2
- mensaje inicial: `quiero un procesador`
- presupuesto: `250000`
- marca: `Intel`
- uso: `oficina`
- prioridad: `precio`

#### Caso 3
- mensaje inicial: `quiero memoria ram`
- presupuesto: `90000`
- marca: `sin preferencia`
- uso: `diseno grafico`
- prioridad: `calidad`

Qué deberías ver:

- preguntas guiadas cuando falten datos
- una recomendación principal
- alternativas adicionales
- explicación del resultado
- imágenes de los componentes recomendados

## Qué reglas sigue la IA de recomendaciones

La parte de recomendaciones fue integrada para respetar el comportamiento real del catálogo. Actualmente:

- no recomienda sin presupuesto
- no recomienda productos por encima del presupuesto
- usa filtros de uso:
  - `gaming`
  - `oficina`
  - `edicion`
  - `diseno grafico`
  - `general`
- usa prioridad:
  - `calidad`
  - `precio`
  - `calidad/precio`

## Logs y monitoreo

### Consola del navegador

El frontend imprime eventos útiles en DevTools:

- `GM FAQ REQUEST`
- `GM FAQ RESPONSE`
- `GM REC REQUEST`
- `GM REC RESPONSE`
- `GM FAQ USER ACTION`
- `GM REC USER ACTION`
- `GM REC QUICK OPTION`
- `GM REC UI RESULT`

### MongoDB Atlas

Si configuraste `MongoDB`:

- `FAQ` guarda logs según `groq-proxy/.env`
- `Recomendaciones` guarda logs según `backend/.env`

## Guía rápida para el profesor

Si el objetivo es solo levantar y probar el proyecto:

### 1. Abrir la raíz del proyecto

```powershell
cd C:\gmcomponents-ia-EVA-1
```

### 2. Ejecutar

```powershell
npm.cmd start
```

### 3. Abrir la app

- [http://localhost:4200/ia-hub](http://localhost:4200/ia-hub)

### 4. Validar FAQ

Probar con:

- `que es gm components`
- `que venden`
- `graficas nvidia`

### 5. Validar Recomendaciones

Probar con:

- componente: `tarjeta grafica`
- presupuesto: `600000`
- marca: `AMD`
- uso: `gaming`
- prioridad: `calidad/precio`

### 6. Confirmar que:

- FAQ responde sin error
- recomendaciones hacen preguntas guiadas si faltan datos
- recomendaciones respetan el presupuesto
- aparecen imágenes en los resultados
- la app muestra una recomendación principal y alternativas

## Problemas comunes

### No responde FAQ

Revisa:

- `groq-proxy/.env`
- que el puerto `8787` esté levantado
- que `GROQ_API_KEY` y `VOYAGE_API_KEY` sean válidas

### No responde Recomendaciones

Revisa:

- `backend/.env`
- que el puerto `4000` esté levantado
- que el backend haya iniciado sin errores

### No aparecen imágenes en recomendaciones

Revisa:

- que el backend de recomendaciones esté levantado
- que el frontend esté cargando desde `http://localhost:4200/ia-hub`
- que la ruta `http://localhost:4000/api/gm-assets/...` responda

## Notas técnicas

- El módulo `FAQ` usa embeddings y RAG para recuperar contexto antes de responder.
- El módulo de `Recomendaciones` usa lógica de negocio para el ranking principal y una capa RAG adicional para mejorar la explicación final.
- Los archivos `.env` no deben subirse al repositorio.

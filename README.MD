# GM-COMPONENTS IA FAQ con RAG

Proyecto académico desarrollado para la asignatura **Ingeniería de Soluciones con IA (ISY0101)**.

Este proyecto implementa una solución de **Preguntas Frecuentes (FAQ)** para una tienda de componentes computacionales llamada **GM-COMPONENTS**, utilizando una arquitectura basada en **LLM + RAG (Retrieval-Augmented Generation)**.

La solución permite responder preguntas sobre la tienda, sus categorías de productos y productos específicos, combinando información de:
- una base de conocimiento FAQ interna
- un catálogo de productos externo
- embeddings vectoriales
- un modelo de lenguaje para generar respuestas finales

---

## 1. Objetivo del proyecto

Diseñar e implementar una solución de IA que permita responder consultas de clientes de una tienda de hardware, mejorando la precisión de las respuestas mediante el uso de **RAG**, embeddings y recuperación de información relevante.

---

## 2. Caso de uso

La organización simulada/real **GM-COMPONENTS** vende componentes de hardware para computadores, como:
- tarjetas gráficas
- procesadores
- memorias RAM
- placas madre
- gabinetes

El problema abordado es que los usuarios necesitan consultar rápidamente:
- qué vende la tienda
- qué productos hay por categoría
- disponibilidad de stock
- información de productos específicos

Para resolver esto, se implementó un **FAQ inteligente con RAG**, capaz de recuperar contexto y responder de forma más útil que un sistema de FAQ estático.

---

## 3. Tecnologías utilizadas

### Frontend
- Angular
- Ionic

### Backend
- Node.js
- Express

### IA / RAG
- Groq para generación de respuestas
- Voyage AI para embeddings
- índice vectorial local en JSON

### Fuente de datos
- Catálogo externo consumido desde OnRender
- FAQ interna en archivo JSON

---

## 4. Arquitectura general

La solución está compuesta por los siguientes elementos:

1. **Frontend Angular/Ionic**
- Recibe la pregunta del usuario
- Carga el catálogo de productos
- Envía la pregunta y el catálogo al backend FAQ

2. **Backend Node/Express (`groq-proxy`)**
- Recibe la consulta
- Ejecuta el flujo FAQ
- Intenta responder con el pipeline RAG
- Si el RAG falla, usa un fallback legacy

3. **Pipeline RAG**
- Convierte la pregunta a embedding
- Recupera documentos relevantes del índice
- Recupera productos relacionados
- Construye contexto
- Envía el contexto al modelo LLM

4. **Modelo LLM**
- Genera la respuesta final usando el contexto recuperado

---

## 5. Estructura del proyecto

```text
gmcomponentes_ia_demo/
├── src/
│   ├── app/
│   │   ├── ia-hub/
│   │   ├── services/
│   │   └── models/
│   └── environments/
├── groq-proxy/
│   ├── knowledge/
│   ├── lib/
│   ├── rag/
│   │   ├── config/
│   │   ├── documents/
│   │   ├── embeddings/
│   │   ├── pipelines/
│   │   ├── retrieval/
│   │   ├── scripts/
│   │   └── data/
│   ├── routes/
│   ├── services/
│   ├── .env
│   └── server.js
└── package.json

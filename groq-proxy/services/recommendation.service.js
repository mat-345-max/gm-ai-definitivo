const recommendationApiUrl =
  process.env.RECOMMENDATION_API_URL || 'http://localhost:4000/api/recommendations/chat';

function buildFallbackResponse(payload = {}) {
  return {
    mode: 'result',
    answer:
      'Recomendacion para GM-COMPONENTS\n\nResumen\nNo se pudo generar la recomendacion en este intento. Vuelve a intentarlo con el mismo texto.',
    suggestions: [],
    nextStep: 'done',
    quickOptions: [],
    state: {
      baseRequest: payload?.state?.baseRequest || payload?.message || '',
      budget: payload?.state?.budget || payload?.budget
    },
    confidence: 0.3
  };
}

async function handleRecommendation(payload) {
  try {
    const response = await fetch(recommendationApiUrl, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json'
      },
      body: JSON.stringify(payload || {})
    });

    const text = await response.text();
    const data = text.trim() ? JSON.parse(text) : {};

    if (!response.ok) {
      throw new Error(`recommendation_proxy_status_${response.status}`);
    }

    return data;
  } catch (error) {
    console.error('Error conectando con la IA de recomendaciones principal:', error);
    return buildFallbackResponse(payload);
  }
}

module.exports = {
  handleRecommendation
};

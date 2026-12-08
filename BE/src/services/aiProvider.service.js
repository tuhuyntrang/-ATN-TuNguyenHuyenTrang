import appConfig from '../config/app.config.js';

const fetchWithTimeout = async (url, options, timeoutMs) => {
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), timeoutMs);
  try {
    return await fetch(url, { ...options, signal: controller.signal });
  } finally {
    clearTimeout(timer);
  }
};

const callGroq = async ({ systemPrompt, history = [], userMessage, modelOverride = null }) => {
  const apiKey = appConfig.ai.groqApiKey;
  if (!apiKey) return null;

  const model = modelOverride || appConfig.ai.groqModel || 'groq/compound-mini';
  const messages = [
    { role: 'system', content: systemPrompt },
    ...history.map((h) => ({
      role: h.role === 'assistant' ? 'assistant' : 'user',
      content: h.content,
    })),
    { role: 'user', content: userMessage },
  ];

  const response = await fetchWithTimeout(
    'https://api.groq.com/openai/v1/chat/completions',
    {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        Authorization: `Bearer ${apiKey}`,
      },
      body: JSON.stringify({
        model,
        messages,
        temperature: 0.35,
        max_tokens: 1400,
      }),
    },
    appConfig.ai.timeoutMs
  );

  if (!response.ok) {
    const errText = await response.text().catch(() => '');
    throw new Error(`Groq HTTP ${response.status} (${model}): ${errText.slice(0, 220)}`);
  }

  const data = await response.json();
  const text = data?.choices?.[0]?.message?.content?.trim();
  if (!text) {
    throw new Error(`Groq (${model}) trả về nội dung rỗng`);
  }

  return {
    text,
    provider: 'groq',
    model,
  };
};

const callGemini = async ({ systemPrompt, history = [], userMessage }) => {
  const apiKey = appConfig.ai.geminiApiKey;
  if (!apiKey) return null;

  const model = appConfig.ai.geminiModel || 'gemini-2.0-flash';
  const contents = [
    ...history.map((h) => ({
      role: h.role === 'assistant' ? 'model' : 'user',
      parts: [{ text: h.content }],
    })),
    { role: 'user', parts: [{ text: userMessage }] },
  ];

  const url = `https://generativelanguage.googleapis.com/v1beta/models/${encodeURIComponent(
    model
  )}:generateContent?key=${encodeURIComponent(apiKey)}`;

  const response = await fetchWithTimeout(
    url,
    {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        system_instruction: { parts: [{ text: systemPrompt }] },
        contents,
        generationConfig: {
          temperature: 0.35,
          maxOutputTokens: 1400,
        },
      }),
    },
    appConfig.ai.timeoutMs
  );

  if (!response.ok) {
    const errText = await response.text().catch(() => '');
    throw new Error(`Gemini HTTP ${response.status} (${model}): ${errText.slice(0, 220)}`);
  }

  const data = await response.json();
  const text = data?.candidates?.[0]?.content?.parts
    ?.map((p) => p.text || '')
    .join('')
    .trim();

  if (!text) {
    throw new Error(`Gemini (${model}) trả về nội dung rỗng`);
  }

  return {
    text,
    provider: 'gemini',
    model,
  };
};

export const generateAIResponse = async ({ systemPrompt, history = [], userMessage }) => {
  const errors = [];

  // 1. Primary: Groq with resilient model fallback chain
  if (appConfig.ai.groqApiKey) {
    const candidateModels = [
      ...new Set([
        appConfig.ai.groqModel,
        'openai/gpt-oss-20b',
        'openai/gpt-oss-120b',
        'qwen/qwen3.8-27b',
      ].filter(Boolean)),
    ];

    for (const modelName of candidateModels) {
      try {
        const res = await callGroq({
          systemPrompt,
          history,
          userMessage,
          modelOverride: modelName,
        });
        if (res) return res;
      } catch (err) {
        errors.push(err.message);
      }
    }
  }

  // 2. Fallback: Gemini API
  if (appConfig.ai.geminiApiKey) {
    try {
      const res = await callGemini({ systemPrompt, history, userMessage });
      if (res) return res;
    } catch (err) {
      errors.push(err.message);
    }
  }

  if (errors.length > 0 && appConfig.nodeEnv === 'development') {
    console.warn('[AI Provider Fallback -> Local Engine]', errors.join(' | '));
  }

  return null;
};

export default {
  generateAIResponse,
};

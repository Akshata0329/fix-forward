import test from 'node:test'
import assert from 'node:assert/strict'
import { createAiProvider } from '../src/services/ai/ai.provider.js'
import { createGeminiEmbeddingProvider } from '../src/services/ai/gemini-embedding.provider.js'

const DIMENSIONS = 1536

function embeddingResponse(vector = Array(DIMENSIONS).fill(0.25)) {
  return {
    ok: true,
    status: 200,
    json: async () => ({ embedding: { values: vector } }),
  }
}

test('Gemini embedding adapter calls native embedContent with requested dimensions and task type', async () => {
  let request
  const provider = createGeminiEmbeddingProvider({
    apiKey: 'test-gemini-key',
    fetchImpl: async (url, options) => {
      request = { url, options }
      return embeddingResponse()
    },
  })

  const [vector] = await provider.embedTexts(['Harmless report text'], {
    taskTypes: ['RETRIEVAL_QUERY'],
  })
  const body = JSON.parse(request.options.body)

  assert.equal(provider.embeddingModel, 'gemini-embedding-001')
  assert.equal(provider.embeddingDimensions, DIMENSIONS)
  assert.match(request.url, /\/v1beta\/models\/gemini-embedding-001:embedContent$/)
  assert.equal(request.options.method, 'POST')
  assert.equal(Boolean(request.options.headers['x-goog-api-key']), true)
  assert.deepEqual(body, {
    model: 'models/gemini-embedding-001',
    content: { parts: [{ text: 'Harmless report text' }] },
    taskType: 'RETRIEVAL_QUERY',
    outputDimensionality: DIMENSIONS,
  })
  assert.equal(vector.length, DIMENSIONS)
})

test('Gemini embedding adapter defaults to document retrieval and preserves input order', async () => {
  const requests = []
  const provider = createGeminiEmbeddingProvider({
    apiKey: 'test-gemini-key',
    fetchImpl: async (_url, options) => {
      const body = JSON.parse(options.body)
      requests.push(body)
      return embeddingResponse(Array(DIMENSIONS).fill(body.content.parts[0].text === 'first' ? 0.1 : 0.2))
    },
  })

  const vectors = await provider.embedTexts(['first', 'second'])

  assert.deepEqual(requests.map((request) => request.taskType), [
    'RETRIEVAL_DOCUMENT',
    'RETRIEVAL_DOCUMENT',
  ])
  assert.equal(vectors[0][0], 0.1)
  assert.equal(vectors[1][0], 0.2)
})

test('Gemini embedding adapter rejects missing credentials without making a request', async () => {
  let requested = false
  const provider = createGeminiEmbeddingProvider({
    apiKey: '',
    fetchImpl: async () => {
      requested = true
      return embeddingResponse()
    },
  })

  assert.equal(provider.isConfigured(), false)
  await assert.rejects(
    () => provider.embedTexts(['Harmless text']),
    (error) => error.statusCode === 503 && /GEMINI_API_KEY/.test(error.message),
  )
  assert.equal(requested, false)
})

for (const [status, applicationStatus, message] of [
  [400, 400, /rejected the embedding request/],
  [401, 502, /could not authenticate/],
  [403, 502, /not authorized/],
  [429, 503, /rate-limited/],
  [500, 502, /could not complete/],
]) {
  test(`Gemini embedding adapter handles upstream HTTP ${status} safely`, async () => {
    const provider = createGeminiEmbeddingProvider({
      apiKey: 'test-gemini-key',
      fetchImpl: async () => ({ ok: false, status, json: async () => ({ private: 'do not expose' }) }),
    })

    await assert.rejects(
      () => provider.embedTexts(['Harmless text']),
      (error) => error.statusCode === applicationStatus &&
        message.test(error.message) &&
        !/private|test-gemini-key/.test(error.message),
    )
  })
}

test('Gemini embedding adapter rejects malformed dimensions and non-finite vector values', async () => {
  for (const invalidVector of [
    Array(DIMENSIONS - 1).fill(0.1),
    [...Array(DIMENSIONS - 1).fill(0.1), Number.NaN],
  ]) {
    const provider = createGeminiEmbeddingProvider({
      apiKey: 'test-gemini-key',
      fetchImpl: async () => embeddingResponse(invalidVector),
    })

    await assert.rejects(
      () => provider.embedTexts(['Harmless text']),
      (error) => error.statusCode === 502 && /invalid embedding vector/.test(error.message),
    )
  }
})

test('AI provider selects generation and embedding providers independently', async () => {
  const openAi = {
    providerName: 'OpenAI',
    embeddingModel: 'text-embedding-3-small',
    isConfigured: () => true,
    generateJson: async () => ({ source: 'openai' }),
    embedTexts: async () => [[0, 1]],
  }
  const gemini = {
    providerName: 'Gemini',
    isConfigured: () => true,
    generateJson: async () => ({ source: 'gemini' }),
  }
  const geminiEmbedding = {
    embeddingModel: 'gemini-embedding-001',
    isConfigured: () => true,
    embedTexts: async (texts) => texts.map(() => Array(DIMENSIONS).fill(0.1)),
  }

  const geminiAll = createAiProvider({
    providerName: 'gemini',
    embeddingProviderName: 'gemini',
    openAi,
    gemini,
    geminiEmbedding,
  })
  assert.deepEqual(await geminiAll.generateJson({}), { source: 'gemini' })
  assert.equal(geminiAll.embeddingModel, 'gemini-embedding-001')
  assert.equal((await geminiAll.embedTexts(['Harmless text']))[0].length, DIMENSIONS)

  const openAiGeneration = createAiProvider({
    providerName: 'openai',
    embeddingProviderName: 'gemini',
    openAi,
    gemini,
    geminiEmbedding,
  })
  assert.deepEqual(await openAiGeneration.generateJson({}), { source: 'openai' })
  assert.equal(openAiGeneration.embeddingModel, 'gemini-embedding-001')
})

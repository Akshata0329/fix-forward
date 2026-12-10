import test from 'node:test'
import assert from 'node:assert/strict'
import { createResolutionEvidenceAnalyzer } from '../src/services/ai/resolutionEvidence.service.js'
import { createOpenAiProvider } from '../src/services/ai/openai.provider.js'
import { createGeminiProvider } from '../src/services/ai/gemini.provider.js'

const issue = {
  title: 'Water leak near Central Road',
  description: 'A damaged water pipe is leaking near a busy road.',
  category: 'Water & Drainage',
  address: 'Central Road',
}

const evidence = {
  note: 'The pipe was repaired by the city crew.',
  uploadedAt: new Date('2026-02-01T10:00:00.000Z'),
  images: [{ url: 'https://res.cloudinary.com/fixforward-test/image/upload/v1/fixforward/issues/repaired.jpg' }],
}

function createProvider(overrides = {}) {
  return {
    isConfigured: () => true,
    supportsImageAnalysis: () => false,
    async generateJson() {
      return {
        outcome: 'inconclusive',
        confidence: 0.55,
        reasoning: 'The explanation is relevant, but the evidence does not clearly establish the repair.',
        addressedAspects: ['The reported leak is mentioned.'],
        missingOrContradictoryEvidence: ['A clear view of the repaired pipe is needed.'],
        limitations: [],
      }
    },
    ...overrides,
  }
}

test('resolution analyzer validates likely resolved, potentially unresolved, and inconclusive outcomes', async () => {
  for (const outcome of ['likely_resolved', 'potentially_unresolved', 'inconclusive']) {
    const analyzer = createResolutionEvidenceAnalyzer({
      provider: createProvider({
        async generateJson() {
          return {
            outcome,
            confidence: 0.81,
            reasoning: `The evidence supports an ${outcome} assessment for this issue.`,
            addressedAspects: ['The reported pipe leak is discussed.'],
            missingOrContradictoryEvidence: [],
            limitations: [],
          }
        },
      }),
    })
    const result = await analyzer.analyze({ issue, evidence })
    assert.equal(result.outcome, outcome)
    assert.equal(result.confidence, 0.81)
    assert.equal(result.imageAnalysisPerformed, false)
    assert.ok(result.limitations.some((limitation) => /text-only assessment/.test(limitation)))
  }
})

test('text-only provider does not receive image URLs and reports the limitation', async () => {
  let request
  const analyzer = createResolutionEvidenceAnalyzer({
    provider: createProvider({
      async generateJson(value) {
        request = value
        return {
          outcome: 'inconclusive',
          confidence: 0.4,
          reasoning: 'The citizen explanation does not establish that the specific pipe was repaired.',
          addressedAspects: [],
          missingOrContradictoryEvidence: ['No textual repair detail is provided.'],
          limitations: [],
        }
      },
    }),
    cloudName: 'fixforward-test',
  })

  const result = await analyzer.analyze({ issue, evidence })
  assert.equal(request.imageUrls, undefined)
  assert.equal(result.imageAnalysisPerformed, false)
  assert.ok(result.limitations.some((limitation) => /Image understanding is not enabled/.test(limitation)))
  assert.match(request.systemPrompt, /Never claim that an image proves facts/)
})

test('image-capable mode sends only URLs from the configured Cloudinary account', async () => {
  let request
  const analyzer = createResolutionEvidenceAnalyzer({
    provider: createProvider({
      supportsImageAnalysis: () => true,
      async generateJson(value) {
        request = value
        return {
          outcome: 'likely_resolved',
          confidence: 0.72,
          reasoning: 'The image visibly shows a repaired pipe, but cannot establish repair quality or permanence.',
          addressedAspects: ['A pipe fitting appears connected.'],
          missingOrContradictoryEvidence: [],
          limitations: ['Image context cannot confirm the location.'],
        }
      },
    }),
    cloudName: 'fixforward-test',
  })
  const result = await analyzer.analyze({
    issue,
    evidence: {
      ...evidence,
      images: [
        evidence.images[0],
        { url: 'https://attacker.example/image.jpg' },
        { url: 'http://res.cloudinary.com/fixforward-test/image/upload/unsafe.jpg' },
      ],
    },
  })

  assert.deepEqual(request.imageUrls, [evidence.images[0].url])
  assert.equal(result.imageAnalysisPerformed, true)
  assert.equal(result.outcome, 'likely_resolved')
})

test('provider outage and invalid structured responses fail explicitly', async () => {
  const unavailable = createResolutionEvidenceAnalyzer({
    provider: createProvider({ isConfigured: () => false }),
  })
  await assert.rejects(
    () => unavailable.analyze({ issue, evidence }),
    (error) => error.statusCode === 503,
  )

  const invalid = createResolutionEvidenceAnalyzer({
    provider: createProvider({
      generateJson: async () => ({
        outcome: 'resolved',
        confidence: 1.4,
        reasoning: 'Too certain.',
        addressedAspects: [],
        missingOrContradictoryEvidence: [],
        limitations: [],
      }),
    }),
  })
  await assert.rejects(
    () => invalid.analyze({ issue, evidence }),
    (error) => error.statusCode === 502,
  )
})

test('OpenAI-compatible provider sends image input only when image support is enabled', async () => {
  let requestBody
  const provider = createOpenAiProvider({
    apiKey: 'test-key',
    baseUrl: 'https://provider.test/v1',
    chatModel: 'vision-model',
    imageAnalysisEnabled: true,
    fetchImpl: async (_url, options) => {
      requestBody = JSON.parse(options.body)
      return {
        ok: true,
        status: 200,
        json: async () => ({
          choices: [{
            message: {
              content: JSON.stringify({
                outcome: 'inconclusive',
                confidence: 0.5,
                reasoning: 'There is not enough visible detail to verify the repair.',
                addressedAspects: [],
                missingOrContradictoryEvidence: [],
                limitations: [],
              }),
            },
          }],
        }),
      }
    },
  })

  assert.equal(provider.supportsImageAnalysis(), true)
  await provider.generateJson({
    systemPrompt: 'Assess evidence.',
    userPrompt: '{"issue":"report"}',
    imageUrls: [evidence.images[0].url],
  })
  assert.equal(requestBody.messages[1].content[0].type, 'text')
  assert.equal(requestBody.messages[1].content[1].type, 'image_url')
})

test('Gemini provider keeps image analysis disabled and rejects image URLs', async () => {
  let requested = false
  const provider = createGeminiProvider({
    apiKey: 'test-gemini-key',
    fetchImpl: async () => {
      requested = true
      throw new Error('Image requests should not be sent')
    },
  })

  assert.equal(provider.supportsImageAnalysis(), false)
  await assert.rejects(
    () => provider.generateJson({
      systemPrompt: 'Assess evidence.',
      userPrompt: '{}',
      imageUrls: [evidence.images[0].url],
    }),
    (error) => error.statusCode === 400 && /Image analysis is disabled/.test(error.message),
  )
  assert.equal(requested, false)
})

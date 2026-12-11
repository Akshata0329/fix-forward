import test from 'node:test'
import assert from 'node:assert/strict'
import { createCivicKnowledgeService } from '../src/services/knowledge/civicKnowledge.service.js'
import { createKnowledgeController } from '../src/controllers/knowledge.controller.js'
for (const count of [0, 3]) test(`public direct method ignores ${count} indexed documents`, async () => {
  let reads = 0
  const service = createCivicKnowledgeService({ configuredProvider: 'gemini', provider: {providerName:'Gemini',isConfigured:()=>true,generateJson:async()=>({kind:'civic',serviceIds:['bwssb']}),embedTexts:()=>assert.fail('embedding called')}, documentRepository:{countDocuments:async()=>{reads++;return count}},vectorSearchRepository:{search:()=>assert.fail('retrieval called')} })
  const result = await service.askDirect({question:'Where do I report a water leak?'})
  assert.equal(reads,0); assert.equal(result.citations[0].label,'Helpline 1916')
})
function invoke(service) {
  return new Promise((resolve,reject)=>createKnowledgeController(service).ask({body:{question:'A civic question'}},{status(code){assert.equal(code,200);return this},json:resolve},reject))
}
test('controller calls direct only',async()=>{const result=await invoke({askDirect:async()=>({answer:'Direct guidance'}),ask:()=>assert.fail('legacy called')});assert.equal(result.data.answer,'Direct guidance')})
test('controller never falls back when direct method absent',async()=>{let calls=0;await assert.rejects(()=>invoke({ask:()=>{calls++}}),TypeError);assert.equal(calls,0)})
test('controller never falls back when direct fails',async()=>{let calls=0;await assert.rejects(()=>invoke({askDirect:async()=>{throw new Error('provider unavailable')},ask:()=>{calls++}}),/provider unavailable/);assert.equal(calls,0)})
test('status reports direct Gemini readiness independently of indexed document count and rejects non-Gemini provider', async () => {
  const ready = createCivicKnowledgeService({
    configuredProvider: 'gemini',
    provider: { providerName: 'Gemini', isConfigured: () => true, isEmbeddingConfigured: () => false },
    documentRepository: { countDocuments: async () => 0 },
  })
  const s1 = await ready.getStatus()
  assert.equal(s1.assistantReady, true)
  assert.equal(s1.providerConfigured, true)
  assert.equal(s1.assistantMode, 'direct_gemini')
  assert.equal(s1.knowledgeBaseReady, false)

  const wrongProvider = createCivicKnowledgeService({
    configuredProvider: 'openai',
    provider: { providerName: 'OpenAI', isConfigured: () => true, isEmbeddingConfigured: () => true },
    documentRepository: { countDocuments: async () => 5 },
  })
  const s2 = await wrongProvider.getStatus()
  assert.equal(s2.assistantReady, false)
  assert.equal(s2.providerConfigured, false)
  assert.equal(s2.knowledgeBaseReady, true)
})

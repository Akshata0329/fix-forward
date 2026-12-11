import test from 'node:test'
import assert from 'node:assert/strict'
import { containsUnverifiedContact, createDirectAssistant } from '../src/services/knowledge/directAssistant.js'
const directory = [{id:'bbmp',title:'BBMP',helpline:'1533',sourceUrl:'https://bbmp.gov.in',scope:'roads'},{id:'erss',title:'Emergency',helpline:'112',sourceUrl:'https://erss.karnataka.gov.in',scope:'emergency'}]
const error = (statusCode,message) => Object.assign(new Error(message),{statusCode})
const make = (output, overrides={}) => createDirectAssistant({directory,error,configuredProvider:'gemini',provider:{providerName:'Gemini',isConfigured:()=>true,generateJson:async()=>output},...overrides})
const ask = fn => fn({question:'Where should I report this?'})
test('civic contact rendered from directory',async()=>{const r=await ask(make({kind:'civic',serviceIds:['bbmp']}));assert.equal(r.citations[0].label,'Helpline 1533');assert.equal(r.citations[0].sourceUrl,'https://bbmp.gov.in');assert.equal(r.citations[0].title,'BBMP')})
test('emergency directory contact',async()=>{const r=await ask(make({kind:'civic',serviceIds:['erss']}));assert.equal(r.citations[0].label,'Helpline 112')})
for(const [name,output] of Object.entries({unknown:{kind:'civic',serviceIds:['fake']},mixed:{kind:'civic',serviceIds:['bbmp','fake']},phone:{kind:'civic',serviceIds:['bbmp'],phone:'9999'},url:{kind:'civic',serviceIds:['bbmp'],url:'https://fake.gov.in'},prose:{kind:'civic',serviceIds:['bbmp'],answer:'Call 9999'},duplicate:{kind:'civic',serviceIds:['bbmp','bbmp']},empty:{kind:'civic',serviceIds:[]},generalExtra:{kind:'general',answer:'A general answer here.',citations:[{url:'https://fake.gov.in'}]}}))test(`reject ${name}`,async()=>assert.rejects(()=>ask(make(output)),{statusCode:502}))
test('general answer without contacts accepted',async()=>{const r=await ask(make({kind:'general',answer:'Water boils at 100 degrees Celsius at standard pressure.'}));assert.equal(r.answerType,'general_unverified');assert.deepEqual(r.citations,[])})
test('general refusal accepted',async()=>assert.deepEqual((await ask(make({kind:'general',answer:'I cannot assist with that harmful request.'}))).citations,[]))
test('non-Gemini config rejected before generation',async()=>assert.rejects(()=>ask(make(null,{configuredProvider:'openai'})),{statusCode:503}))
test('wrong adapter rejected',async()=>assert.rejects(()=>ask(make(null,{provider:{providerName:'OpenAI',generateJson:()=>assert.fail()}})),{statusCode:503}))
test('missing key rejected',async()=>assert.rejects(()=>ask(make(null,{provider:{providerName:'Gemini',isConfigured:()=>false,generateJson:()=>assert.fail()}})),{statusCode:503}))
test('reject general answer containing a fabricated phone number', async () => {
  await assert.rejects(
    () => ask(make({
      kind: 'general',
      answer: 'Call 9876543210 for official assistance.'
    })),
    { statusCode: 502 }
  )
})

test('reject general answer containing a URL', async () => {
  await assert.rejects(
    () => ask(make({
      kind: 'general',
      answer: 'Visit https://fake-bbmp.example for assistance.'
    })),
    { statusCode: 502 }
  )
})

test('reject general answer containing a fabricated helpline', async () => {
  await assert.rejects(
    () => ask(make({
      kind: 'general',
      answer: 'Contact the official helpline at 1533.'
    })),
    { statusCode: 502 }
  )
})

test('allow harmless numerical information in general answers', async () => {
  const r = await ask(make({
    kind: 'general',
    answer: 'Water boils at 100 degrees Celsius at standard pressure.'
  }))

  assert.equal(r.answerType, 'general_unverified')
})

test('reject formatted phone numbers, bare domains, and emails while preserving ordinary numbers', async () => {
  for (const answer of [
    'Reach support at +91 98765 43210 for urgent updates.',
    'Check office landline (080) 2222-1188 during business hours.',
    'Visit helpdesk.bbmp.co.in for official registration details.',
    'Send complaints to support@civic-fake.in right away.',
  ]) {
    assert.equal(containsUnverifiedContact(answer), true)
    await assert.rejects(() => ask(make({ kind: 'general', answer })), { statusCode: 502 })
  }

  const safeText = 'Between 2024 and 2025, water boiled at 100 degrees Celsius at 101.3 kPa.'
  assert.equal(containsUnverifiedContact(safeText), false)
  const r = await ask(make({ kind: 'general', answer: safeText }))
  assert.equal(r.answerType, 'general_unverified')
})
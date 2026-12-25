import test from 'node:test';
import assert from 'node:assert/strict';
import { handleAlexa } from '../src/skill.js';

const ask = (query) => ({
  session: { sessionId: 's1' },
  request: { type: 'IntentRequest', intent: { name: 'AskIntent', slots: { query: { value: query } } } },
});

test('guarda o histórico e responde', async () => {
  const store = {};
  const deps = {
    load: async (id) => store[id] ?? [],
    save: async (id, h) => (store[id] = h),
    ask: async (m) => `eco ${m.length}`,
  };
  const r1 = await handleAlexa(ask('oi'), deps);
  assert.equal(r1.response.outputSpeech.text, 'eco 1');
  assert.equal(r1.response.shouldEndSession, false);
  const r2 = await handleAlexa(ask('e agora'), deps);
  assert.equal(r2.response.outputSpeech.text, 'eco 3'); // user, assistant, user
});

test('erro do modelo vira fala, sem salvar', async () => {
  let saved = false;
  const r = await handleAlexa(ask('oi'), {
    load: async () => [],
    save: async () => (saved = true),
    ask: async () => { throw new Error('x'); },
  });
  assert.match(r.response.outputSpeech.text, /Não consegui/);
  assert.equal(saved, false);
});

test('stop encerra a sessão', async () => {
  const r = await handleAlexa(
    { session: { sessionId: 's1' }, request: { type: 'IntentRequest', intent: { name: 'AMAZON.StopIntent' } } },
    {},
  );
  assert.equal(r.response.shouldEndSession, true);
});

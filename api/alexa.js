import Anthropic from '@anthropic-ai/sdk';
import { Redis } from '@upstash/redis';
import verifier from 'alexa-verifier';
import { handleAlexa } from '../src/skill.js';

// A assinatura da Alexa é calculada sobre os bytes exatos do corpo.
export const config = { api: { bodyParser: false } };

const redis = Redis.fromEnv();

const SYSTEM =
  'Você conversa por voz através de um Echo. Responda em português do Brasil, em no máximo três frases curtas, ' +
  'sem markdown, listas, código nem símbolos: tudo será lido em voz alta.';

// O resumo dos projetos é gravado por scripts/sync-status.mjs.
async function system() {
  const status = await redis.get('projects:status');
  return status ? `${SYSTEM}\n\nEstado atual dos projetos do usuário (use só se ele perguntar sobre projetos):\n${status}` : SYSTEM;
}

async function askClaude(messages) {
  const r = await new Anthropic().messages.create({
    model: 'claude-haiku-5-5',
    max_tokens: 300,
    system: await system(),
    messages,
  });
  return r.content.map((b) => b.text ?? '').join('').trim();
}

// API compatível com a da OpenAI: um POST basta, sem SDK.
async function askNvidia(messages) {
  const r = await fetch('https://integrate.api.nvidia.com/v1/chat/completions', {
    method: 'POST',
    headers: { 'content-type': 'application/json', authorization: `Bearer ${process.env.NVIDIA_API_KEY}` },
    body: JSON.stringify({
      model: process.env.NVIDIA_MODEL ?? 'nvidia/nemotron-3.5-lightning-30b-a3b',
      max_tokens: 300,
      chat_template_kwargs: { enable_thinking: false }, // raciocínio consumia todos os tokens e deixava content nulo
      messages: [{ role: 'system', content: await system() }, ...messages],
    }),
  });
  if (!r.ok) throw new Error(`nvidia ${r.status} ${(await r.text()).slice(0, 300)}`);
  const choice = (await r.json()).choices[0];
  // não ler o raciocínio em voz alta
  const text = (choice.message.content ?? '').replace(/<think>[\s\S]*?<\/think>/g, '').trim();
  if (!text) throw new Error(`resposta vazia: ${JSON.stringify(choice).slice(0, 600)}`);
  return text;
}

const deps = {
  load: async (sid) => (await redis.get(`s:${sid}`)) ?? [],
  save: (sid, history) => redis.set(`s:${sid}`, history, { ex: 3600 }),
  ask: process.env.PROVIDER === 'claude' ? askClaude : askNvidia, // padrão: nvidia, por enquanto
};

export default async function handler(req, res) {
  let raw = '';
  for await (const chunk of req) raw += chunk;
  try {
    // shortcut: sem verificação fora da Vercel (teste local); em produção é sempre verificada.
    if (process.env.VERCEL) {
      await new Promise((ok, no) =>
        verifier(req.headers.signaturecertchainurl, req.headers['signature-256'], raw, (e) => (e ? no(e) : ok())),
      );
    }
    const body = JSON.parse(raw);
    if (body.session?.application?.applicationId !== process.env.ALEXA_SKILL_ID) {
      console.error('alexa: applicationId diferente de ALEXA_SKILL_ID');
      return res.status(403).end();
    }
    res.status(200).json(await handleAlexa(body, deps));
  } catch (e) {
    console.error('alexa handler:', e);
    res.status(400).end();
  }
}

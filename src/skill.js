const say = (text, end = false) => ({
  version: '1.0',
  response: {
    outputSpeech: { type: 'PlainText', text },
    ...(!end && { reprompt: { outputSpeech: { type: 'PlainText', text: 'Pode falar.' } } }),
    shouldEndSession: end,
  },
});

const HELP = 'Diga "pergunte" e a sua pergunta.';

// load/save: histórico por sessão; ask: chama o modelo com as mensagens.
export async function handleAlexa(body, { load, save, ask }) {
  const req = body.request;
  if (req.type === 'SessionEndedRequest') return { version: '1.0', response: {} };
  if (req.type === 'LaunchRequest') return say(`Oi! ${HELP}`);
  if (req.type !== 'IntentRequest') return say('Não entendi.', true);

  const { name, slots } = req.intent;
  if (name === 'AMAZON.StopIntent' || name === 'AMAZON.CancelIntent') return say('Até mais.', true);
  if (name !== 'AskIntent') return say(HELP);

  const query = slots?.query?.value;
  if (!query) return say(`Não ouvi a pergunta. ${HELP}`);

  const sid = body.session.sessionId;
  const history = await load(sid);
  history.push({ role: 'user', content: query });
  let answer;
  try {
    answer = await ask(history);
  } catch (e) {
    console.error('ask falhou:', e);
    return say('Não consegui falar com o Claude agora. Tente de novo.');
  }
  history.push({ role: 'assistant', content: answer });
  await save(sid, history.slice(-20)); // pares user/assistant: sempre começa em user
  return say(answer);
}

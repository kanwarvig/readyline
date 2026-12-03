import { interpret } from './engine.mjs';

// Hosted demos do not contact a model service. The local server opts in explicitly.
const localMode = ['localhost', '127.0.0.1'].includes(location.hostname)
  ? fetch('./agent-status.json').then(async response => {
      if (!response.ok || !response.headers.get('content-type')?.includes('application/json')) return false;
      return (await response.json()).enabled === true;
    }).catch(() => false)
  : Promise.resolve(false);

export async function parseUpdate(text, homeId) {
  if (!(await localMode)) return interpret(text, homeId);
  const response = await fetch('./interpret', {
    method: 'POST',
    headers: {'Content-Type': 'application/json'},
    body: JSON.stringify({text, homeId})
  });
  if (!response.ok) throw new Error('Local model unavailable. Check Ollama or use a scenario button.');
  const result = await response.json();
  const event = interpret(text, homeId);
  if (event.type !== result.type) delete event.scopeId;
  return {...event, type: result.type, text, modelReview: result.review};
}


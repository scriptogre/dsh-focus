import { z } from '../config.js'

export const name = 'dsh-focus-jev-check'
export const inject = ['connection', 'sessionQuery', 'jev']
export const Config = z.object({
  separateThreshold: z.number().min(0).max(1).step(0.01).default(0.9).volatile(),
  splitThreshold: z.number().min(0).max(1).step(0.01).default(0.9).volatile(),
  keepThreshold: z.number().min(0).max(1).step(0.01).default(0.2).volatile(),
  maxLength: z.number().min(1).max(100000).step(1).default(8000).volatile(),
})

const featureId = 'one-task-per-chat'
const segmenter = new Intl.Segmenter(undefined, { granularity: 'sentence' })
const criteria = {
  true: 'The user wants an independent outcome beyond the original finish line. A related feature can be separate work.',
  false: 'The user clarifies, corrects, tests, unblocks or finishes the original task, answers a question, or controls the conversation.',
}

async function checkTask(ctx, id, message, signal, config) {
  const setting = (key, fallback) => config?.[key]?.get?.() ?? fallback
  const observation = await ctx.sessionQuery.observeSession(id, { signal, projectionMode: 'none' })
  let task
  try {
    task = observation.data.getState('titleInput')?.value?.first?.text
  } finally {
    observation[Symbol.dispose]()
  }
  if (!task || task.length > setting('maxLength', 8000)) return null
  if (/\b(?:Bearer\s+|(?:password|api[_-]?key|token|secret)\s*[:=]|sk-\w{12})/i.test(task + '\n' + message)) return null

  const questions = [{ id: 'separate', kind: 'noul', criteria,
    prompt: 'Does the message request any separate task beyond the original task and its completion criteria, even alongside a follow-up?' }]
  const parts = [...segmenter.segment(message)]
  if (parts.length > 1 && parts.length <= 6 && !message.includes('```')) {
    for (const [i, part] of parts.entries()) {
      questions.push({ id: `part${i}`, kind: 'noul', criteria,
        prompt: { question: 'Does this sentence request only separate work?', sentence: part.segment } })
    }
  }
  const result = await ctx.jev.judgeOnce({
    featureId, link: { sessionId: id }, signal,
    refresh: () => ({ state: { task, message }, questions }),
  })
  if (result.kind !== 'ok') throw new Error('Focus check unavailable')
  const scores = new Map(result.response.answers.filter(a => a.kind === 'noul').map(a => [a.id, a.probability]))
  const separate = scores.get('separate')
  if (!(separate >= 0 && separate <= 1)) throw new Error('Missing focus judgment')
  if (separate < setting('separateThreshold', 0.9)) return null

  const side = parts.findIndex((_, i) => scores.get(`part${i}`) >= setting('splitThreshold', 0.9))
  if (side >= 0 && parts.every((_, i) => i === side || scores.get(`part${i}`) <= setting('keepThreshold', 0.2))) {
    const { index, segment } = parts[side]
    return { split: { start: index, end: index + segment.length } }
  }
  return {}
}

export function apply(ctx, config) {
  ctx.effect(() => ctx.jev.registerFeature({
    id: featureId, name: 'One task per chat',
    description: 'Pause clear side tasks before sending them in DSH Web.',
    settingsDescription: 'Jev receives and records your first request and follow-up text. Files stay out of the check.',
  }))
  ctx.connection.fetch.register({
    path: '/api/dsh-focus/check', methods: ['POST'], requestBody: 'buffered',
    async fetch(request) {
      if (request.headers.get('content-type') !== 'application/json') return new Response(null, { status: 415 })
      const { id, text } = await request.json().catch(() => null) ?? {}
      if (typeof id !== 'string' || !id || typeof text !== 'string' || !text.trim() || text.length > (config?.maxLength?.get?.() ?? 8000)) return new Response(null, { status: 400 })
      if (!ctx.jev.isFeatureEnabled(featureId)) return new Response(null, { status: 204 })
      try {
        const signal = AbortSignal.any([request.signal, AbortSignal.timeout(2500)])
        const held = await checkTask(ctx, id, text, signal, config)
        return held ? Response.json(held) : new Response(null, { status: 204 })
      } catch {
        return new Response(null, { status: 503 })
      }
    },
  })
}

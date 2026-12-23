import { execFile } from 'node:child_process'
import { homedir } from 'node:os'
import { join } from 'node:path'
import { promisify } from 'node:util'

const featureId = 'one-task-per-chat'
const maxLength = 8000
const segmenter = new Intl.Segmenter(undefined, { granularity: 'sentence' })
const criteria = {
  true: 'The user wants an independent outcome beyond the original finish line. A related feature can be separate work.',
  false: 'The user clarifies, corrects, tests, unblocks or finishes the original task, answers a question, or controls the conversation.',
}

async function checkTask(ctx, id, message, signal) {
  const observation = await ctx.sessionQuery.observeSession(id, { signal, projectionMode: 'none' })
  let task
  try {
    task = observation.data.getState('titleInput')?.value?.first?.text
  } finally {
    observation[Symbol.dispose]()
  }
  if (!task || task.length > maxLength) return null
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
  if (separate < 0.9) return null

  // Offer only a verbatim split. Never invent or silently send the rest.
  const side = parts.findIndex((_, i) => scores.get(`part${i}`) >= 0.9)
  if (side >= 0 && parts.every((_, i) => i === side || scores.get(`part${i}`) <= 0.2)) {
    const { index, segment } = parts[side]
    return { split: { start: index, end: index + segment.length } }
  }
  return {}
}

export async function captureTask(text, run = promisify(execFile)) {
  const helper = join(homedir(), '.agents/skills/managing-tasks/scripts/managing-tasks')
  const firstLine = text.split('\n', 1)[0].trim()
  const title = Array.from(firstLine).slice(0, 160).join('')
  const description = text === title ? [] : ['--description', text]
  const { stdout } = await run(helper, ['task', 'add', '--json', ...description, '--', title], { timeout: 15000 })
  if (!JSON.parse(stdout).id) throw new Error('No Todoist receipt')
}

export function registerTaskCheck(ctx) {
  ctx.effect(() => ctx.jev.registerFeature({
    id: featureId, name: 'One task per chat',
    description: 'Pause clear side tasks before sending them in DSH Web.',
    settingsDescription: 'Jev receives and records your first request and follow-up text. Files stay out of the check.',
  }))
  ctx.connection.fetch.register({
    path: '/api/dsh-focus/task', methods: ['POST'], requestBody: 'buffered',
    async fetch(request) {
      if (request.headers.get('content-type') !== 'application/json') return new Response(null, { status: 415 })
      const { id, action, text } = await request.json().catch(() => null) ?? {}
      if (typeof id !== 'string' || !id || typeof text !== 'string' || !text.trim() || text.length > maxLength
        || !['check', 'capture'].includes(action)) return new Response(null, { status: 400 })
      if (!ctx.jev.isFeatureEnabled(featureId)) return new Response(null, { status: action === 'check' ? 204 : 409 })
      try {
        if (action === 'capture') {
          await captureTask(text.trim())
          return Response.json({ captured: true })
        }
        const signal = AbortSignal.any([request.signal, AbortSignal.timeout(2500)])
        const held = await checkTask(ctx, id, text, signal)
        return held ? Response.json(held) : new Response(null, { status: 204 })
      } catch {
        return new Response(null, { status: 503 })
      }
    },
  })
}

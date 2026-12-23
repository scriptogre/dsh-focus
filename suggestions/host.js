import { execFile } from 'node:child_process'
import { homedir } from 'node:os'
import { join } from 'node:path'
import { promisify } from 'node:util'

export const name = 'dsh-focus-suggestions'
export const inject = ['connection']

const maxLength = 8000

export async function captureTask(text, run = promisify(execFile)) {
  const helper = join(homedir(), '.agents/skills/managing-tasks/scripts/managing-tasks')
  const firstLine = text.split('\n', 1)[0].trim()
  const title = Array.from(firstLine).slice(0, 160).join('')
  const description = text === title ? [] : ['--description', text]
  const { stdout } = await run(helper, ['task', 'add', '--json', ...description, '--', title], { timeout: 15000 })
  if (!JSON.parse(stdout).id) throw new Error('No Todoist receipt')
}

export function apply(ctx) {
  ctx.connection.fetch.register({
    path: '/api/dsh-focus/capture', methods: ['POST'], requestBody: 'buffered',
    async fetch(request) {
      if (request.headers.get('content-type') !== 'application/json') return new Response(null, { status: 415 })
      const { text } = await request.json().catch(() => null) ?? {}
      if (typeof text !== 'string' || !text.trim() || text.length > maxLength) return new Response(null, { status: 400 })
      try {
        await captureTask(text.trim())
        return Response.json({ captured: true })
      } catch {
        return new Response(null, { status: 503 })
      }
    },
  })
}

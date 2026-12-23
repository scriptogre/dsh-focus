import { createRequire } from 'node:module'
import { join } from 'node:path'
import { z } from '../config.js'

export const name = 'dsh-focus-parallel-sessions-limit'
export const inject = ['agents', 'sessionController', 'commands', 'subagents', 'sessionQuery', 'connection', 'storageDomain']
export const Config = z.object({
  limitEnabled: z.boolean().default(true).volatile(),
  maxSessions: z.number().min(1).max(10).step(1).default(3).volatile(),
  suggestCapture: z.boolean().default(true).volatile(),
  suggestNewSession: z.boolean().default(true).volatile(),
  suggestSplit: z.boolean().default(true).volatile(),
  suggestNeededHere: z.boolean().default(true).volatile(),
})

const full = 'Focus is full. Open the dots beside New session to manage them.'

// DSH 0.3 has no pre-inbox veto. Wrap only the three send methods, preserving each caller's Cordis context.
function guardMethod(ctx, service, key, guard) {
  const target = service[Symbol.for('cordis.original')] ?? service
  const previous = Object.getOwnPropertyDescriptor(target, key)
  const send = target[key]
  if (typeof send !== 'function') throw new Error(`Focus: missing ${key}`)
  function submit(...args) {
    return guard(args[0], () => send.apply(this, args))
  }
  ctx.effect(() => {
    Object.defineProperty(target, key, { configurable: true, writable: true, value: submit })
    return () => {
      if (target[key] !== submit) return
      if (previous) Object.defineProperty(target, key, previous)
      else delete target[key]
    }
  })
}

async function findRoot(ctx, id) {
  const visited = new Set()
  while (!visited.has(id)) {
    visited.add(id)
    const agent = ctx.agents.get(id)
    if (agent) return ctx.subagents.rootOf(agent).id
    const observation = await ctx.sessionQuery.observeSession(id)
    try {
      const { origin, parentSession } = observation.header
      if (origin !== 'subagent' || !parentSession) return id
      id = parentSession
    } finally {
      observation[Symbol.dispose]()
    }
  }
  throw new Error('Focus: circular subagent ancestry')
}

export async function apply(ctx, config) {
  const setting = (key, fallback) => {
    const value = config?.[key]?.get?.()
    return value === undefined ? fallback : value
  }
  const maxSessions = () => Math.max(1, Math.floor(setting('maxSessions', 3)))
  const require = createRequire(process.env.DSH_INSTALL_DIR ? join(process.env.DSH_INSTALL_DIR, 'package.json') : process.argv[1])
  const { RemoteError } = require('@deepseek-ai/dsh-typert-protocol')
  const { z } = require('zod')
  const domain = await ctx.storageDomain.open({
    name: 'dsh_focus', version: 1, tables: { chats: { valueSchema: z.number() } },
  })
  ctx.effect(() => () => domain.close())
  const chats = domain.table('chats')
  const slots = new Map(Array.from(chats.entries(), ([id, since]) => [id, { since, accepted: true, pending: 0 }]))

  function isRunning(id) {
    return ctx.agents.list().some(agent => agent.status === 'running' && ctx.subagents.rootOf(agent).id === id)
  }

  async function release(id, slot) {
    slot.removing = true
    try {
      await chats.delete(id)
      slots.delete(id)
    } finally {
      slot.removing = false
    }
  }

  ctx.on('workspace/session-archived', ({ sessionId }) => {
    const slot = slots.get(sessionId)
    if (slot) return release(sessionId, slot)
  })

  async function admit(id, send) {
    if (!setting('limitEnabled', true)) return send()
    let slot = slots.get(id)
    if (!slot) {
      if (slots.size >= maxSessions()) throw new RemoteError('gateway/bad-request', full, {})
      // Reserve before yielding. Two tabs cannot both claim the last slot.
      slot = { since: Date.now(), pending: 0, accepted: false }
      slots.set(id, slot)
      slot.saved = chats.put(id, slot.since)
    }
    if (slot.removing) throw new RemoteError('gateway/bad-request', 'This chat is being set aside. Try again.', {})
    slot.pending++
    try {
      await slot.saved
      const result = await send()
      if (result?.result?.kind !== 'error') slot.accepted = true
      return result
    } finally {
      slot.pending--
      if (!slot.accepted && !slot.pending) await release(id, slot)
    }
  }

  guardMethod(ctx, ctx.sessionController, 'prompt', (request, send) => admit(request.sessionId, send))
  guardMethod(ctx, ctx.commands, 'execute', (agent, send) => admit(ctx.subagents.rootOf(agent).id, send))
  guardMethod(ctx, ctx.subagents, 'prompt', async (request, send) => admit(await findRoot(ctx, request.childSessionId), send))

  // Cover interactive messages delivered directly to an Agent, without intercepting scheduled work.
  ctx.on('agent/pre-step', async ({ agent, messages }, next) => {
    if (!setting('limitEnabled', true)) return next()
    if (!messages.some(m => m.source?.kind === 'user' || m.source?.kind === 'retry')) return next()
    const id = ctx.subagents.rootOf(agent).id
    if (slots.has(id) && !slots.get(id).removing) return next()
    try {
      await admit(id, () => true)
    } catch (error) {
      if (error.code === 'gateway/bad-request') return { kind: 'reject' }
      throw error
    }
    return next()
  })

  ctx.connection.fetch.register({
    path: '/api/dsh-focus', methods: ['GET', 'POST'], requestBody: 'buffered',
    async fetch(request) {
      if (request.method === 'POST') {
        if (request.headers.get('content-type') !== 'application/json') return new Response(null, { status: 415 })
        const body = await request.json().catch(() => null)
        const slot = slots.get(body?.id)
        if (!slot || slot.since !== body.since || slot.pending || slot.removing || isRunning(body.id)) {
          return new Response(null, { status: 409 })
        }
        await release(body.id, slot)
      }
      return Response.json(Array.from(slots, ([id, slot]) => ({
        id, since: slot.since, busy: Boolean(slot.pending || slot.removing || isRunning(id)),
      })), { headers: { 'cache-control': 'no-store' } })
    },
  })

  // Include work already in progress on first installation. Never interrupt an existing turn.
  if (!setting('limitEnabled', true)) return
  for (const agent of ctx.agents.list()) {
    if (slots.size >= maxSessions()) break
    if (agent.status === 'running' && agent.session.header.origin !== 'subagent') await admit(agent.id, () => true)
  }
}

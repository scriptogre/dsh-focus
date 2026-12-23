import assert from 'node:assert/strict'
import { createRequire } from 'node:module'
import { join } from 'node:path'
import test from 'node:test'

const require = createRequire(join(process.env.DSH_INSTALL_DIR, 'package.json'))
const { Context, Service } = require('@deepseek-ai/cordis')
// Exercise the send path and dock actions without rendering the Web UI.
let client
globalThis.window = { __ModuleLoader__: { load: entry => { client = entry.factory(() => ({})) } } }
await import('../client.js')
delete globalThis.window

function setup(t, answer = {}, settings = {}) {
  const values = { limitEnabled: true, maxSessions: 3, suggestCapture: true, suggestNewSession: true, suggestSplit: true, suggestNeededHere: true, ...settings }
  const config = Object.fromEntries(Object.entries(values).map(([key, value]) => [key, { get: () => value, getSnapshot: () => value, subscribe: () => () => {} }]))
  const ctx = new Context()
  const sent = [], requests = [], notices = [], created = []
  const state = { draft: 'Test login. Add a PDF export.', draftRev: 1, phase: 'plain', occurrences: [] }
  const session = { getSnapshot: () => ({ sessionId: 'original' }) }
  const shell = {
    state: { getSnapshot: () => state },
    setDraft(text) { state.draft = text; state.draftRev++ },
    notify(level, text) { notices.push([level, text]) },
    submit: mode => send(mode),
  }
  class Conversation extends Service {
    constructor() { super(ctx, 'conversation') }
    input = { for: () => shell }
    async sendSession(target, text, files, mode) { sent.push({ target, text, files, mode }); return { kind: 'success' } }
  }
  new Conversation()
  const disposers = []
  let actions
  const sessions = {
    scope: id => id,
    create: async options => { created.push(options); return 'fresh' },
    retain: id => ({ ready: Promise.resolve({ session: { prompt: async content => { sent.push({ id, content }); return { ok: true } } } }), release() {} }),
  }
  client.apply({
    sessions, conversation: ctx.conversation, effect: register => disposers.push(register()),
    locale: { register() {}, bind: () => key => key },
    slots: { inject: (_, fn) => fn(), register(options) { if (options.name === 'conversation.input.dock') actions = options.inject('original') } },
  }, config)
  t.after(() => { while (disposers.length) disposers.pop()() })
  t.mock.method(globalThis, 'fetch', async (path, opts) => {
    if (path === '/api/dsh-focus') return Response.json([])
    const request = JSON.parse(opts.body)
    requests.push(request)
    if (path === '/api/dsh-focus/capture') return Response.json({ captured: true })
    return answer ? Response.json(answer) : new Response(null, { status: 204 })
  })
  const send = (mode = 'steer', signal = new AbortController().signal) => ctx.conversation.sendSession(session, state.draft, ['file'], mode, signal)
  return { send, shell, state, sent, requests, created, notices, actions, session, disposers }
}

test('repeated Enter cannot bypass a hold; Needed here sends the original once', async t => {
  const { send, sent, requests, actions, state, session } = setup(t)
  assert.equal((await send()).kind, 'error')
  assert.equal((await send()).kind, 'error')
  assert.equal(requests.length, 1)
  assert.equal(sent.length, 0)
  const held = actions.getTask()
  held.sendOnce()
  held.sendOnce()
  assert.deepEqual(sent, [{ target: session, text: state.draft, files: ['file'], mode: 'steer' }])
  assert.equal((await send()).kind, 'error')
  assert.equal(requests.length, 2)
})

test('Suggest split captures only the side request and leaves the rest unsent', async t => {
  const { send, state, sent, requests, actions } = setup(t, { split: { start: 12, end: 29 } })
  await send()
  await Promise.all([actions.act('capture', { part: true }), actions.act('capture', { part: true })])
  assert.deepEqual(requests[1], { text: 'Add a PDF export.' })
  assert.equal(requests.length, 2)
  assert.equal(state.draft, 'Test login.')
  assert.equal(sent.length, 0)
})

test('new session starts with just the draft and keeps concurrent edits here', async t => {
  const { send, shell, state, sent, created, actions } = setup(t)
  await send('queue')
  const text = state.draft
  const moving = actions.act('start', { workspace: 'shop' })
  shell.setDraft('Do not lose this edit.')
  await moving
  assert.deepEqual(created, [{ workspaceId: 'shop' }])
  assert.deepEqual(sent, [{ id: 'fresh', content: [{ type: 'text', text }] }])
  assert.equal(state.draft, 'Do not lose this edit.')
})

test('full slots and failed captures keep the draft', async t => {
  const { send, created, state, actions, notices } = setup(t)
  const text = state.draft
  await send()
  t.mock.method(globalThis, 'fetch', async path => path === '/api/dsh-focus' ? Response.json([{}, {}, {}]) : new Response(null, { status: 503 }))
  await actions.act('start')
  await actions.act('capture')
  assert.equal(created.length, 0)
  assert.equal(state.draft, text)
  assert.deepEqual(notices.map(([level]) => level), ['error', 'error'])
})

test('a late judgment cannot send or replace an edited draft', async t => {
  const { send, shell, state, sent, actions } = setup(t, null)
  const pending = send()
  shell.setDraft('Try another approach.')
  await pending
  assert.equal(sent.length, 0)
  assert.equal(actions.getTask(), undefined)
  assert.equal(state.draft, 'Try another approach.')
})

test('linked references prevent partial capture that would lose their meaning', async t => {
  const { send, state, actions } = setup(t, { split: { start: 12, end: 29 } })
  state.occurrences.push({ source: 'file' })
  await send()
  assert.equal(actions.getTask().split, null)
})

test('aborted attempts never send, normal replies pass, unloading restores the sink', async t => {
  const { send, sent, requests, disposers } = setup(t, null)
  await send('queue', AbortSignal.abort())
  assert.equal(sent.length, 0)
  assert.equal((await send()).kind, 'success')
  const checked = requests.length
  while (disposers.length) disposers.pop()()
  assert.equal((await send()).kind, 'success')
  assert.equal(requests.length, checked)
})
test('new session respects the configured session cap', async t => {
  const { send, created, actions } = setup(t, {}, { maxSessions: 1 })
  await send()
  t.mock.method(globalThis, 'fetch', async path => path === '/api/dsh-focus' ? Response.json([{}]) : new Response(null, { status: 503 }))
  await actions.act('start', { workspace: 'shop' })
  assert.equal(created.length, 0)
})

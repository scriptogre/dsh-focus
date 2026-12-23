import assert from 'node:assert/strict'
import { mkdtemp, rm } from 'node:fs/promises'
import { createRequire } from 'node:module'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import test from 'node:test'
import { apply } from '../parallel-sessions-limit/host.js'

const require = createRequire(join(process.env.DSH_INSTALL_DIR, 'package.json'))
const { DomainFacility } = require('@deepseek-ai/dsh-storage-domain')
const { JsonStorageBackend } = require('@deepseek-ai/dsh-storage-json')
const { Context, Service } = require('@deepseek-ai/cordis')

async function setup(t, settings = {}) {
  const dir = await mkdtemp(join(tmpdir(), 'dsh-focus-'))
  const backend = new JsonStorageBackend(dir)
  const storageDomain = new DomainFacility({ storage: { backend: { get: () => backend } }, emit() {} }, { backend: 'json' })
  const calls = []
  const agents = []
  const ctx = new Context()
  class Controller extends Service {
    constructor() { super(ctx, 'sessionController') }
    async prompt({ sessionId, fail, wait }) {
      assert.equal(this.ctx.invocation, 'caller')
      if (fail) throw new Error('upload failed')
      if (wait) await wait
      calls.push(sessionId)
      return { accepted: true }
    }
  }
  new Controller()
  const caller = ctx.extend({ invocation: 'caller' })
  const prompt = (sessionId, extras) => caller.sessionController.prompt({ sessionId, ...extras })
  const configValues = { limitEnabled: true, maxSessions: 3, ...settings }
  const config = Object.fromEntries(Object.keys(configValues).map(key => [key, { get: () => configValues[key] }]))
  const disposers = []
  let route, preStep, archived
  const host = {
    storageDomain, sessionController: ctx.sessionController,
    inject() {},
    effect: register => disposers.push(register()),
    on: (name, fn) => {
      if (name === 'agent/pre-step') preStep = fn
      if (name === 'workspace/session-archived') archived = fn
    },
    connection: { fetch: { register: r => { route = r } } },
    agents: { list: () => agents, get: id => agents.find(agent => agent.id === id) },
    commands: { execute: async () => ({ result: { kind: 'success' } }) },
    subagents: { rootOf: agent => agent.root ?? agent, prompt: async () => ({ messageId: 'ok' }) },
  }
  const read = async () => (await route.fetch(new Request('https://localhost/api/dsh-focus'))).json()
  const release = async chat => (await route.fetch(new Request('https://localhost/api/dsh-focus', {
    method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify(chat),
  }))).status
  async function unload() {
    while (disposers.length) await disposers.pop()()
  }
  t.after(async () => {
    await unload()
    await rm(dir, { recursive: true })
  })
  await apply(host, config)
  return { host, calls, agents, prompt, read, release, unload, preStep, archived, configValues }
}

test('three simultaneous wins, no fourth delivery, no queue, manual release and restart', async t => {
  const { host, prompt, calls, read, release, unload, preStep, config } = await setup(t)
  const results = await Promise.allSettled(['a', 'b', 'c', 'd'].map(id => prompt(id)))
  assert.deepEqual(results.map(r => r.status), ['fulfilled', 'fulfilled', 'fulfilled', 'rejected'])
  assert.match(results[3].reason.message, /Focus is full/)
  assert.deepEqual(calls, ['a', 'b', 'c'])
  await prompt('b')
  await assert.rejects(host.commands.execute({ id: 'd' }), /Focus is full/)
  assert.deepEqual(await preStep({ agent: { id: 'd' }, messages: [{ source: { kind: 'user' } }] }, assert.fail), { kind: 'reject' })
  assert.equal(await preStep({ agent: { id: 'd' }, messages: [{ source: { kind: 'schedule' } }] }, () => 'ok'), 'ok')
  const [first] = await read()
  await unload()
  await apply(host, config)
  await assert.rejects(prompt('d'), /Focus is full/)
  assert.equal(await release({ ...first, since: 0 }), 409)
  assert.equal(await release(first), 200)
  assert.deepEqual(calls, ['a', 'b', 'c', 'b'])
  await prompt('d')
  assert.deepEqual((await read()).map(chat => chat.id), ['b', 'c', 'd'])
  await unload()
  await prompt('e')
})

test('failed sends release reservations; active children share and protect their parent', async t => {
  const { host, prompt, agents, read, release } = await setup(t)
  await assert.rejects(prompt('a', { fail: true }), /upload failed/)
  assert.deepEqual(await read(), [])
  await prompt('a')
  const child = { id: 'child', root: { id: 'a' }, status: 'running' }
  agents.push(child)
  await host.subagents.prompt({ childSessionId: 'child' })
  const [first] = await read()
  assert.equal((await read()).length, 1)
  assert.equal(first.busy, true)
  assert.equal(await release(first), 409)
  child.status = 'idle'
  const { promise, resolve } = Promise.withResolvers()
  const sending = prompt('a', { wait: promise })
  assert.equal(await release(first), 409)
  resolve()
  await sending
  assert.equal(await release(first), 200)
})

test('archiving a focused chat releases its slot', async t => {
  const { prompt, read, archived } = await setup(t)
  await prompt('a')
  await prompt('b')
  await prompt('c')
  await archived({ sessionId: 'b' })
  assert.deepEqual((await read()).map(chat => chat.id), ['a', 'c'])
  await archived({ sessionId: 'missing' })
  await prompt('d')
  assert.deepEqual((await read()).map(chat => chat.id), ['a', 'c', 'd'])
})
test('limit settings change the cap and can disable the limit', async t => {
  const { prompt, configValues } = await setup(t, { maxSessions: 2 })
  await prompt('a')
  await prompt('b')
  await assert.rejects(prompt('c'), /Focus is full/)
  configValues.limitEnabled = false
  await prompt('c')
  configValues.limitEnabled = true
  await assert.rejects(prompt('d'), /Focus is full/)
})

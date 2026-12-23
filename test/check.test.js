import assert from 'node:assert/strict'
import test from 'node:test'
import { apply } from '../jev-check/host.js'

function setup({ task = 'Fix the checkout crash on Safari.', enabled = true, scores = [0.98] } = {}) {
  let route, feature
  const calls = []
  const ctx = {
    effect: start => start(),
    connection: { fetch: { register: r => { route = r } } },
    sessionQuery: { async observeSession(id) {
      assert.equal(id, 'current')
      return { data: { getState(key) {
        assert.equal(key, 'titleInput')
        return { value: { first: task ? { text: task } : null } }
      } }, [Symbol.dispose]() {} }
    } },
    jev: {
      registerFeature: f => { feature = f },
      isFeatureEnabled: id => enabled && id === feature.id,
      async judgeOnce({ featureId, refresh, link }) {
        assert.equal(featureId, feature.id)
        assert.equal(link.sessionId, 'current')
        if (!scores) return { kind: 'failed' }
        const request = refresh()
        calls.push(request)
        return { kind: 'ok', response: { answers: request.questions.map(({ id, kind }, i) => ({ id, kind, probability: scores[i] })) } }
      },
    },
  }
  apply(ctx)
  const check = text => route.fetch(new Request('https://localhost' + route.path, {
    method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ id: 'current', text }),
  }))
  return { check, calls }
}

test('disabled checks, first messages, and credentials never reach Jev', async () => {
  for (const options of [{ enabled: false }, { task: '' }]) {
    const { check, calls } = setup(options)
    assert.equal((await check('Fix the checkout crash.')).status, 204)
    assert.equal(calls.length, 0)
  }
  const { check, calls } = setup()
  assert.equal((await check('token=synthetic')).status, 204)
  assert.equal(calls.length, 0)
})

test('only clear new work pauses delivery, without changing the original task', async () => {
  const { check, calls } = setup()
  assert.equal((await check('Add gift cards.')).status, 200)
  assert.deepEqual(calls[0].state, { task: 'Fix the checkout crash on Safari.', message: 'Add gift cards.' })
  for (const score of [0.02, 0.53, 0.89]) {
    assert.equal((await setup({ scores: [score] }).check('Try Safari 18 too.')).status, 204)
  }
})

test('a mixed draft can split at exact sentence boundaries', async () => {
  const { check } = setup({ scores: [0.97, 0.01, 0.99] })
  const text = 'Test the fix. Add gift cards.'
  const { split } = await (await check(text)).json()
  assert.equal(text.slice(split.start, split.end).trim(), 'Add gift cards.')
  assert.equal((text.slice(0, split.start) + text.slice(split.end)).trim(), 'Test the fix.')
})

test('a service failure is not a negative answer', async () => {
  const { check } = setup({ scores: null })
  assert.equal((await check('Try Safari 18 too.')).status, 503)
})

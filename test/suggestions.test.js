import assert from 'node:assert/strict'
import test from 'node:test'
import { apply, captureTask } from '../suggestions/host.js'

function route() {
  let handler
  apply({
    connection: { fetch: { register: r => { handler = r } } },
  })
  return text => handler.fetch(new Request('https://localhost' + handler.path, {
    method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ text }),
  }))
}

test('blank capture text cannot create a task', async () => {
  assert.equal((await route()('   ')).status, 400)
})

test('capture sends literal text to the Todoist helper and requires a task receipt', async () => {
  const run = async (file, args) => {
    assert.ok(file.endsWith('/managing-tasks/scripts/managing-tasks'))
    assert.deepEqual(args, ['task', 'add', '--json', '--', '--due tomorrow #idea'])
    return { stdout: JSON.stringify({ id: 'idea' }) }
  }
  await captureTask('--due tomorrow #idea', run)
  await assert.rejects(captureTask('No receipt', async () => ({ stdout: '{}' })))
})

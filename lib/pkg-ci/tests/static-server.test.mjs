import assert from 'node:assert/strict'
import { mkdirSync, mkdtempSync, writeFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { after, before, describe, it } from 'node:test'
import { createStaticServer, resolveStaticFile } from '../src/static-server.mjs'

const dir = mkdtempSync(join(tmpdir(), 'cw-serve-'))
mkdirSync(join(dir, 'about'))
writeFileSync(join(dir, 'index.html'), 'home')
writeFileSync(join(dir, 'about', 'index.html'), 'about')
writeFileSync(join(dir, 'work.html'), 'work')
writeFileSync(join(dir, '404.html'), 'missing')
writeFileSync(join(dir, 'app.js'), 'js')

describe('resolveStaticFile', () => {
  it('resolves files, directory indexes and extensionless html', async () => {
    assert.equal(await resolveStaticFile(dir, '/'), join(dir, 'index.html'))
    assert.equal(await resolveStaticFile(dir, '/about'), join(dir, 'about', 'index.html'))
    assert.equal(await resolveStaticFile(dir, '/work'), join(dir, 'work.html'))
    assert.equal(await resolveStaticFile(dir, '/app.js'), join(dir, 'app.js'))
    assert.equal(await resolveStaticFile(dir, '/nope'), null)
  })
  it('never leaves the root', async () => {
    assert.equal(await resolveStaticFile(join(dir, 'about'), '/../index.html'), join(dir, 'about', 'index.html'))
    assert.equal(await resolveStaticFile(join(dir, 'about'), '/%2e%2e/work.html'), null)
  })
})

describe('createStaticServer', () => {
  let server, base
  before(async () => {
    server = createStaticServer(dir)
    await new Promise(r => server.listen(0, '127.0.0.1', r))
    base = `http://127.0.0.1:${server.address().port}`
  })
  after(() => server.close())
  it('serves with content types, and 404.html with a 404', async () => {
    const home = await fetch(`${base}/`)
    assert.equal(home.status, 200)
    assert.match(home.headers.get('content-type'), /text\/html/)
    assert.equal(await home.text(), 'home')
    assert.match((await fetch(`${base}/app.js`)).headers.get('content-type'), /javascript/)
    const missing = await fetch(`${base}/nope`)
    assert.equal(missing.status, 404)
    assert.equal(await missing.text(), 'missing')
  })
})

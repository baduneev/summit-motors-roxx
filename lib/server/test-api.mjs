// Use against an isolated preview only. --write creates a sample lead and an unlisted upload.
import assert from 'node:assert/strict'
import sharp from 'sharp'
const origin = 'http://127.0.0.1:3000'
const user = process.env.ADMIN_USER || 'admin'
const password = process.env.ADMIN_PASSWORD
assert.ok(password, 'Run node --env-file=.env.local lib/server/test-api.mjs')
let cookie = ''

async function request(path, expected, method = 'GET', data, headers) {
  const binary = Buffer.isBuffer(data)
  const res = await fetch(origin + '/api/' + path, {
    method, redirect: 'error', headers: { origin, cookie, 'Content-Type': binary ? 'image/png' : 'application/json', ...headers },
    body: binary ? data : JSON.stringify(data),
  })
  assert.equal(res.status, expected, method + ' ' + path + ' returned ' + res.status)
  console.log(method, path, res.status)
  return res
}
const read = async (...args) => (await request(...args)).json()
const cars = await read('vehicles', 200)
assert.ok(cars.length > 0)
assert.deepEqual(await read('vehicles/' + cars[0].slug, 200), cars[0])
await request('vehicles/missing', 404)
await request('leads', 400, 'POST', { type: 'test-drive', name: 'Preview', phone: '0000000000' })
await request('admin/leads', 401)
await request('admin/vehicles', 401)
await request('admin/session', 403, 'POST', {}, { origin: 'https://example.invalid' })
const auth = await request('admin/session', 200, 'POST', { user, password })
assert.match(auth.headers.get('set-cookie'), /HttpOnly/i)
cookie = auth.headers.get('set-cookie').split(';')[0]
try {
  assert.equal((await read('admin/session', 200)).authenticated, true)
  const items = await read('admin/vehicles', 200)
  const item = items.find(i => i.detail.slug === cars[0].slug)
  assert.deepEqual(item.detail, cars[0])
  await request('admin/vehicles', 400, 'POST', { ...item, detail: { ...item.detail, images: ['//example.invalid/a.png'] } })
  await request('admin/images', 400, 'POST', Buffer.from('not an image'))
  if (process.argv.includes('--write')) {
    const vehicle = item.detail.slug
    const lead = {
      type: 'test-drive', name: 'Preview QA', phone: '+00000000000', email: 'preview@example.invalid',
      vehicle, showroom: 'Arrange with advisor', date: '2099-12-25', time: '13:45', message: 'Sample booking. No follow up required.',
    }
    await request('leads', 400, 'POST', { ...lead, date: '2001-12-25' })
    const { id } = await read('leads', 201, 'POST', lead)
    const { rows } = await read('admin/leads?drives=1&q=Preview&status=New', 200)
    const created = rows.find(r => r.id === id)
    assert.equal(created.date, lead.date)
    assert.equal(created.time, lead.time)
    const edit = { ...created, status: 'Closed', time: '15:00' }
    await request('admin/leads', 200, 'PATCH', edit)
    await request('admin/leads', 409, 'PATCH', edit)
    const csv = await (await request('admin/leads?format=csv&q=Preview&status=Closed', 200)).text()
    assert.ok(csv.includes(id) && csv.includes("'+00000000000") && csv.includes('15:00'))
    const png = await sharp({ create: { width: 12, height: 10, channels: 3, background: '#eeeeee' } }).png().toBuffer()
    const { path } = await read('admin/images', 201, 'POST', png)
    const image = await request(path.slice(5), 200)
    const meta = await sharp(Buffer.from(await image.arrayBuffer())).metadata()
    assert.equal(meta.format, 'webp')
    assert.equal(meta.width, 12)
    // Re-save existing inventory unchanged, then confirm that stale edits fail.
    await request('admin/vehicles', 200, 'POST', item)
    await request('admin/vehicles', 409, 'POST', item)
    assert.deepEqual(await read('vehicles/' + vehicle, 200), item.detail)
  }
} finally {
  await request('admin/session', 200, 'DELETE')
}
await request('admin/leads', 401)
console.log('Dealership API smoke checks passed')

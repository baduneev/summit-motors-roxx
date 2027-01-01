import { createHash } from 'node:crypto'
import { isIP } from 'node:net'
import { ZodError } from 'zod'
import { db } from './db'

export class HttpError extends Error {
  constructor(public status: number, message: string) { super(message) }
}

export async function handle(run: () => Promise<Response>) {
  try {
    const response = await run()
    if (!response.headers.has('Cache-Control')) response.headers.set('Cache-Control', 'private, no-store')
    return response
  } catch (e) {
    let error = new HttpError(500, 'Could not complete the request. Please try again.')
    if (e instanceof HttpError) error = e
    else if (e instanceof ZodError) {
      const issue = e.issues[0]
      error = new HttpError(400, `${issue.path.join('.') || 'Input'} · ${issue.message}`)
    } else console.error('Dealer request failed', e instanceof Error ? e.name : 'Unknown error')
    return Response.json({ error: error.message }, { status: error.status, headers: { 'Cache-Control': 'private, no-store' } })
  }
}

export function checkOrigin(request: Request) {
  const origin = request.headers.get('origin')
  const expected = process.env.PUBLIC_ORIGIN || new URL(request.url).origin
  const host = request.headers.get('host')
  const same = origin === expected || (!process.env.PUBLIC_ORIGIN && origin === new URL(request.url).protocol + '//' + host)
  if ((origin && !same) || request.headers.get('sec-fetch-site') === 'cross-site')
    throw new HttpError(403, 'Please submit from this website')
}

export async function readBytes(request: Request, max: number) {
  checkOrigin(request)
  if (Number(request.headers.get('content-length')) > max) throw new HttpError(413, 'File or form too large')
  const reader = request.body?.getReader()
  if (!reader) throw new HttpError(400, 'Missing request body')
  const chunks: Uint8Array[] = []
  let length = 0
  while (true) {
    const chunk = await reader.read()
    if (chunk.done) break
    length += chunk.value.byteLength
    if (length > max) {
      await reader.cancel()
      throw new HttpError(413, 'File or form too large')
    }
    chunks.push(chunk.value)
  }
  return Buffer.concat(chunks)
}

export async function readJSON(request: Request, max = 16 * 1024): Promise<unknown> {
  if (request.headers.get('content-type')?.split(';')[0].trim() !== 'application/json')
    throw new HttpError(415, 'Expected a JSON request')
  const text = (await readBytes(request, max)).toString('utf8')
  try { return JSON.parse(text) }
  catch { throw new HttpError(400, 'Invalid form data') }
}

// The deployed edge must overwrite this header, never forward a caller's value.
export async function limit(request: Request, action: 'lead' | 'login') {
  const header = process.env.CLIENT_IP_HEADER
  const ip = header && request.headers.get(header)
  const key = ip && isIP(ip) ? ip : 'shared'
  const bucket = action + ':' + createHash('sha256').update(key).digest('hex')
  await db('DELETE FROM dealer_limits WHERE expires <= now()')
  const [count] = await db<{ hits: number }>(`INSERT INTO dealer_limits(bucket,hits,expires)
    VALUES($1,1,now()+interval '10 minutes')
    ON CONFLICT (bucket) DO UPDATE SET hits = dealer_limits.hits + 1 RETURNING hits`, [bucket])
  if (count.hits > (action === 'login' ? 12 : key === 'shared' ? 120 : 15))
    throw new HttpError(429, 'Too many requests. Please try again in 10 minutes.')
}

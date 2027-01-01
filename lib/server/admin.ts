import { createHash, createHmac, randomBytes, timingSafeEqual } from 'node:crypto'
import { cookies } from 'next/headers'
import { db } from './db'
import { checkOrigin, HttpError } from './http'

const user = process.env.ADMIN_USER || 'admin'
const password = process.env.ADMIN_PASSWORD || ''
const cookieName = 'dealer_session'
export const configured = password.length >= 16

function digest(token: string) {
  return createHmac('sha256', password).update(user).update(':').update(token).digest('hex')
}

function hashCredentials(name: string, pass: string) {
  return createHash('sha256').update(JSON.stringify([name, pass])).digest()
}

async function setCookie(value: string, maxAge: number) {
  const store = await cookies()
  store.set(cookieName, value, {
    httpOnly: true, path: '/', sameSite: 'strict', maxAge,
    secure: process.env.PUBLIC_ORIGIN ? process.env.PUBLIC_ORIGIN.startsWith('https://') : process.env.NODE_ENV === 'production',
  })
}

export async function login(name: string, pass: string) {
  if (!configured) throw new HttpError(503, 'Administrator access needs configuration')
  if (!timingSafeEqual(hashCredentials(name, pass), hashCredentials(user, password)))
    throw new HttpError(401, 'Incorrect username or password')
  const token = randomBytes(32).toString('hex')
  await db('DELETE FROM dealer_sessions WHERE expires <= now()')
  await db("INSERT INTO dealer_sessions(digest, expires) VALUES ($1,now()+interval '8 hours')", [digest(token)])
  await setCookie(token, 8 * 3600)
}

export async function logout() {
  const token = (await cookies()).get(cookieName)?.value
  if (token) await db('DELETE FROM dealer_sessions WHERE digest=$1', [digest(token)])
  await setCookie('', 0)
}

export async function signedIn() {
  const token = (await cookies()).get(cookieName)?.value
  if (!configured || !token || !/^[a-f0-9]{64}$/.test(token)) return false
  return !!(await db('SELECT 1 FROM dealer_sessions WHERE digest=$1 AND expires>now()', [digest(token)])).length
}

export async function requireAdmin(request: Request) {
  if (request.method !== 'GET') checkOrigin(request)
  if (!await signedIn()) throw new HttpError(401, 'Please sign in again')
}

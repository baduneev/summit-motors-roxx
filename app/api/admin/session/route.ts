import { z } from 'zod'
import { configured, signedIn, login, logout } from '@/lib/server/admin'
import { handle, readJSON, checkOrigin, limit } from '@/lib/server/http'

export async function GET() {
  return handle(async () => Response.json({ configured, authenticated: await signedIn() }))
}

export async function POST(request: Request) {
  return handle(async () => {
    const body = z.object({ user: z.string().max(128), password: z.string().max(1024) }).parse(await readJSON(request))
    await limit(request, 'login')
    await login(body.user, body.password)
    return Response.json({ authenticated: true })
  })
}

export async function DELETE(request: Request) {
  return handle(async () => {
    checkOrigin(request)
    await logout()
    return Response.json({ authenticated: false })
  })
}

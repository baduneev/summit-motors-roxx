import { db } from '@/lib/server/db'
import { requireAdmin } from '@/lib/server/admin'
import { stock } from '@/lib/server/validation'
import { handle, HttpError, readJSON } from '@/lib/server/http'

export async function GET(request: Request) {
  return handle(async () => {
    await requireAdmin(request)
    return Response.json(await db('SELECT detail, revision FROM vehicles ORDER BY position'))
  })
}

export async function POST(request: Request) {
  return handle(async () => {
    await requireAdmin(request)
    const { detail, revision } = stock.parse(await readJSON(request, 128 * 1024))
    const [saved] = revision === 0
      ? await db('INSERT INTO vehicles (slug,detail) VALUES ($1,$2) ON CONFLICT (slug) DO NOTHING RETURNING revision',
        [detail.slug, JSON.stringify(detail)])
      : await db('UPDATE vehicles SET detail=$2, revision=revision+1 WHERE slug=$1 AND revision=$3 RETURNING revision',
        [detail.slug, JSON.stringify(detail), revision])
    if (!saved) throw new HttpError(409, revision ? 'A newer version exists. Reload before editing.' : 'This URL is already in use.')
    return Response.json(saved)
  })
}

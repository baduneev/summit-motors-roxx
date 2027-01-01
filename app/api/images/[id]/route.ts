import { z } from 'zod'
import { db } from '@/lib/server/db'
import { handle, HttpError } from '@/lib/server/http'

export async function GET(_: Request, context: { params: Promise<{ id: string }> }) {
  return handle(async () => {
    const id = z.uuid().parse((await context.params).id)
    const [row] = await db<{ image: Uint8Array }>('SELECT image FROM vehicle_images WHERE id=$1', [id])
    if (!row) throw new HttpError(404, 'Image not found')
    return new Response(new Uint8Array(row.image), { headers: {
      'Content-Type': 'image/webp', 'X-Content-Type-Options': 'nosniff',
      'Cache-Control': 'public, max-age=31536000, immutable',
    } })
  })
}
